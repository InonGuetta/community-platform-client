import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";
import { createPeerMesh } from "./peerMesh";

// WebRTC cannot run here — there is no browser, no camera and no second peer.
// The mesh takes its connection factory and transport as arguments precisely so
// the parts that actually broke can be exercised without any of that.

class FakePeerConnection {
  static instances = [];
  constructor() {
    this.closed = false;
    this.tracks = [];
    this.transceivers = [];
    this.addedCandidates = [];
    this.remoteDescription = null;
    this.localDescription = null;
    this.connectionState = "new";
    FakePeerConnection.instances.push(this);
  }
  addTrack(track) { this.tracks.push(track); }
  addTransceiver(kind, opts) { this.transceivers.push({ kind, ...opts }); }
  createDataChannel(label) { return { label, made: this.localDescription ? "late" : "before the offer" }; }
  async createOffer() { return { type: "offer", sdp: "offer-sdp" }; }
  async createAnswer() { return { type: "answer", sdp: "answer-sdp" }; }
  async setLocalDescription(d) { this.localDescription = d; }
  async setRemoteDescription(d) { this.remoteDescription = d; }
  async addIceCandidate(candidate) {
    if (!this.remoteDescription) throw new Error("InvalidStateError: no remote description");
    this.addedCandidates.push(candidate);
  }
  close() { this.closed = true; this.connectionState = "closed"; this.onconnectionstatechange?.(); }
}

const build = ({ withCamera = true, ...options } = {}) => {
  FakePeerConnection.instances = [];
  const emitted = [];
  const received = [];
  const lost = [];
  const logged = [];
  const states = [];
  const weak = [];
  const mesh = createPeerMesh({
    createConnection: () => new FakePeerConnection(),
    emit: (event, payload) => emitted.push({ event, payload }),
    onStream: (id, stream) => received.push({ id, stream }),
    onPeerLost: (id) => lost.push(id),
    onPeerState: (id, state) => states.push([id, state]),
    onWeak: (value) => weak.push(value),
    log: (message) => logged.push(message),
    ...options,
  });
  if (withCamera) mesh.setLocalStream({ getTracks: () => [{ kind: "video" }, { kind: "audio" }] });
  return { mesh, emitted, received, lost, logged, states, weak, pcs: FakePeerConnection.instances };
};

// Did any line mention both the peer and the thing that happened to it?
const logMentions = (logged, ...fragments) =>
  logged.some((line) => fragments.every((f) => line.includes(f)));

describe("handshake", () => {
  test("offering attaches local media and sends the offer", async () => {
    const { mesh, emitted, pcs } = build();
    await mesh.offerTo("peerA");

    expect(pcs).toHaveLength(1);
    expect(pcs[0].tracks).toHaveLength(2);
    expect(pcs[0].localDescription.type).toBe("offer");
    expect(emitted[0]).toMatchObject({ event: "offer", payload: { to: "peerA" } });
  });

  test("the answer is applied to the same connection", async () => {
    const { mesh, pcs } = build();
    await mesh.offerTo("peerA");
    await mesh.acceptAnswer("peerA", { type: "answer", sdp: "answered" });

    expect(pcs).toHaveLength(1);
    expect(pcs[0].remoteDescription.sdp).toBe("answered");
  });

  test("an incoming offer is answered", async () => {
    const { mesh, emitted } = build();
    await mesh.acceptOffer("peerB", { type: "offer", sdp: "o" });
    expect(emitted.some((e) => e.event === "answer" && e.payload.to === "peerB")).toBe(true);
  });
});

// Candidates start flowing the moment a description is set, so they routinely
// arrive before the offer that gives them somewhere to land. They used to be
// dropped by an optional-chained lookup, or to throw against a peer with no
// remote description — the likeliest cause of connections that simply failed.
describe("ICE candidates arriving early", () => {
  test("are buffered rather than lost, then replayed in order", async () => {
    const { mesh, pcs } = build();
    await mesh.addCandidate("peerB", { candidate: "c1" });
    await mesh.addCandidate("peerB", { candidate: "c2" });
    expect(pcs[0].addedCandidates).toHaveLength(0);

    await mesh.acceptOffer("peerB", { type: "offer", sdp: "o" });
    expect(pcs[0].addedCandidates.map((c) => c.candidate)).toEqual(["c1", "c2"]);
  });

  test("later candidates apply immediately", async () => {
    const { mesh, pcs } = build();
    await mesh.acceptOffer("peerB", { type: "offer", sdp: "o" });
    await mesh.addCandidate("peerB", { candidate: "late" });
    expect(pcs[0].addedCandidates).toHaveLength(1);
  });

  test("one bad candidate does not abort the rest of the batch", async () => {
    const { mesh, pcs } = build();
    await mesh.addCandidate("peerC", { candidate: "bad" });
    await mesh.addCandidate("peerC", { candidate: "good" });

    const pc = pcs[0];
    const original = pc.addIceCandidate.bind(pc);
    let call = 0;
    pc.addIceCandidate = async (c) => {
      if (++call === 1) throw new Error("malformed");
      return original(c);
    };

    await mesh.acceptOffer("peerC", { type: "offer", sdp: "o" });
    expect(pc.addedCandidates.map((c) => c.candidate)).toEqual(["good"]);
  });
});

test("an offer for a peer we already have reuses the connection", async () => {
  const { mesh, pcs } = build();
  await mesh.offerTo("peerD");
  await mesh.acceptOffer("peerD", { type: "offer", sdp: "o" });

  // The old code built a second RTCPeerConnection and dropped the first into
  // the map unclosed, leaking it and its camera track for the page's lifetime.
  expect(pcs).toHaveLength(1);
  expect(pcs[0].closed).toBe(false);
  expect(mesh.peerCount()).toBe(1);
});

// Without receive-only transceivers the offer carries no media sections at all,
// so the other side answers with nothing and the tile stays black — a naive
// "join anyway" would have looked like it worked and shown nothing.
test("joining without a camera still declares intent to receive", async () => {
  const { mesh, pcs } = build({ withCamera: false });
  await mesh.offerTo("peerE");

  expect(pcs[0].tracks).toHaveLength(0);
  expect(pcs[0].transceivers).toEqual([
    { kind: "video", direction: "recvonly" },
    { kind: "audio", direction: "recvonly" },
  ]);
});

describe("teardown", () => {
  test("removing a peer closes and forgets it, without recursing", async () => {
    const { mesh, lost, pcs } = build();
    await mesh.offerTo("p1");
    mesh.removePeer("p1");

    expect(pcs[0].closed).toBe(true);
    expect(mesh.hasPeer("p1")).toBe(false);
    // close() fires onconnectionstatechange; the map lookup there is what stops
    // it looping back into removal.
    expect(lost).toEqual([]);
  });

  test("closeAll leaves nothing open or tracked", async () => {
    const { mesh, pcs } = build();
    await mesh.offerTo("p1");
    await mesh.offerTo("p2");
    mesh.closeAll();

    expect(pcs.every((pc) => pc.closed)).toBe(true);
    expect(mesh.peerCount()).toBe(0);
  });
});

describe("connection state", () => {
  test("'disconnected' does not drop the peer", async () => {
    const { mesh, lost, pcs } = build();
    await mesh.offerTo("p9");
    pcs[0].connectionState = "disconnected";
    pcs[0].onconnectionstatechange();
    // Routinely transient while ICE re-checks; dropping here would flicker
    // participants out of a working call.
    expect(lost).toEqual([]);
  });

  // Whether they are in the room is the server's to say (USER_LEFT). It used to
  // be decided here, and one network hiccup removed somebody for good.
  test("'failed' keeps the peer, and says it is reconnecting", async () => {
    const { mesh, lost, states, pcs } = build();
    await mesh.offerTo("p9");
    pcs[0].connectionState = "failed";
    pcs[0].onconnectionstatechange();
    expect(lost).toEqual([]);
    expect(states).toEqual([["p9", { reconnecting: true }]]);
    mesh.closeAll();
  });
});

// A track can arrive carrying no stream. ParticipantGrid skips a tile whose
// stream is falsy, so passing that through produced a permanently black square
// with nothing logged anywhere — indistinguishable from a peer whose camera is
// simply off, which is the wrong diagnosis to be led to.
describe("a remote track with no stream", () => {
  test("does not reach onStream", async () => {
    const { mesh, received, logged, pcs } = build();
    await mesh.offerTo("pX");
    pcs[0].ontrack({ streams: [], track: { kind: "video" } });

    expect(received).toEqual([]);
    expect(logMentions(logged, "pX", "no stream")).toBe(true);
  });

  test("a track WITH a stream still does", async () => {
    const { mesh, received, pcs } = build();
    await mesh.offerTo("pY");
    const stream = { id: "remote" };
    pcs[0].ontrack({ streams: [stream], track: { kind: "video" } });

    expect(received).toEqual([{ id: "pY", stream }]);
  });
});

// The mesh used to be entirely silent, so a call that connected at the socket
// level and still showed a black tile left nothing to read. These assert the
// four things anyone diagnosing that actually asks for. Failures are the point:
// a rejected candidate used to be swallowed by a bare `catch {}`, which made
// "every candidate is failing" look exactly like "everything is fine".
describe("tracing", () => {
  test("the handshake and the connection state are traced per peer", async () => {
    const { mesh, logged, pcs } = build();
    await mesh.offerTo("p1");
    expect(logMentions(logged, "p1", "new connection")).toBe(true);
    expect(logMentions(logged, "p1", "offering")).toBe(true);

    await mesh.acceptAnswer("p1", { type: "answer", sdp: "a" });
    expect(logMentions(logged, "p1", "answer")).toBe(true);

    pcs[0].connectionState = "disconnected";
    pcs[0].onconnectionstatechange();
    // Not acted on — transient while ICE re-checks — but a "disconnected" that
    // never settles back is the signature of a call about to go quiet, and it
    // was the one state the handler deliberately ignored in silence.
    expect(logMentions(logged, "p1", "disconnected")).toBe(true);
  });

  test("buffered candidates are reported as a count, not one line each", async () => {
    const { mesh, logged } = build();
    for (let i = 0; i < 5; i++) await mesh.addCandidate("p2", { candidate: `c${i}` });
    // Bursts of dozens per peer: a line each would bury everything else.
    expect(logged.filter((l) => l.includes("candidate")).length).toBe(0);

    await mesh.acceptOffer("p2", { type: "offer", sdp: "o" });
    expect(logMentions(logged, "p2", "replayed 5")).toBe(true);
  });

  test("a rejected candidate is reported instead of swallowed", async () => {
    const { mesh, logged, pcs } = build();
    await mesh.acceptOffer("p3", { type: "offer", sdp: "o" });
    pcs[0].addIceCandidate = async () => { throw new Error("malformed candidate"); };

    await mesh.addCandidate("p3", { candidate: "bad" });
    expect(logMentions(logged, "p3", "malformed candidate")).toBe(true);
  });

  test("an answer for a peer that already left says so", async () => {
    const { mesh, logged } = build();
    await mesh.acceptAnswer("ghost", { type: "answer" });
    expect(logMentions(logged, "ghost", "untracked")).toBe(true);
  });
});

describe("stray signalling", () => {
  test("an answer for an unknown peer is ignored", async () => {
    const { mesh } = build();
    await mesh.acceptAnswer("ghost", { type: "answer" });
    expect(mesh.peerCount()).toBe(0);
  });

  test("removing an unknown peer is a no-op", () => {
    const { mesh } = build();
    expect(() => mesh.removePeer("ghost")).not.toThrow();
  });
});

describe("screen sharing", () => {
  // A transceiver whose receiver keeps its kind while the sender's track
  // changes — the property the real sender lookup depends on.
  const withVideoTransceiver = (pc) => {
    const sender = {
      track: { kind: "video", id: "camera" },
      async replaceTrack(track) { this.track = track; },
    };
    pc.getTransceivers = () => [{ direction: "sendrecv", sender, receiver: { track: { kind: "video" } } }];
    return sender;
  };

  test("a peer who arrives during a share is sent the screen, not the camera", async () => {
    const { mesh, pcs } = build();
    const screen = { kind: "video", id: "screen" };
    await mesh.replaceVideoTrack(screen);
    await mesh.offerTo("late");
    expect(pcs[0].tracks).toContain(screen);
    expect(pcs[0].tracks.some((t) => t.id === "camera")).toBe(false);
  });

  test("the camera can be put back after sending nothing", async () => {
    const { mesh, pcs } = build();
    await mesh.offerTo("peerA");
    const sender = withVideoTransceiver(pcs[0]);

    await mesh.replaceVideoTrack(null);
    expect(sender.track).toBe(null);

    const camera = { kind: "video", id: "camera-again" };
    expect(await mesh.replaceVideoTrack(camera)).toBe(1);
    expect(sender.track).toBe(camera);
  });

  test("a new local stream clears the override", async () => {
    const { mesh, pcs } = build();
    await mesh.replaceVideoTrack({ kind: "video", id: "screen" });
    const camera = { kind: "video", id: "camera" };
    mesh.setLocalStream({ getTracks: () => [camera] });
    await mesh.offerTo("peerB");
    expect(pcs[0].tracks).toEqual([camera]);
  });
});

describe("repairing a lost connection", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const lose = (pc, state = "disconnected") => { pc.connectionState = state; pc.onconnectionstatechange(); };
  const offers = (emitted) => emitted.filter((e) => e.event === "offer").length;

  test("the side that offered offers again, until it is back", async () => {
    const { mesh, emitted, pcs } = build();
    await mesh.offerTo("p");
    const asked = vi.spyOn(pcs[0], "createOffer");
    lose(pcs[0]);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(asked).toHaveBeenCalledWith({ iceRestart: true });
    expect(offers(emitted)).toBe(2);
    await vi.advanceTimersByTimeAsync(4_000);
    expect(offers(emitted)).toBe(3);

    lose(pcs[0], "connected");
    await vi.advanceTimersByTimeAsync(120_000);
    expect(offers(emitted)).toBe(3);
    expect(pcs).toHaveLength(1);
  });

  test("the side that answered waits: two offers at once would answer neither", async () => {
    const { mesh, emitted, pcs } = build();
    await mesh.acceptOffer("p", { type: "offer" });
    lose(pcs[0], "failed");
    await vi.advanceTimersByTimeAsync(120_000);
    expect(offers(emitted)).toBe(0);
  });

  test("someone who left is not called again", async () => {
    const { mesh, emitted, pcs } = build();
    await mesh.offerTo("p");
    lose(pcs[0]);
    mesh.removePeer("p");
    await vi.advanceTimersByTimeAsync(120_000);
    expect(offers(emitted)).toBe(1);
  });
});

describe("fitting what is sent", () => {
  // A connected peer whose senders take parameters and whose stats are given.
  const connect = (pc) => {
    const sender = (kind) => ({
      kind, track: { kind }, encodings: [{}],
      async replaceTrack(track) { this.track = track; },
      getParameters() { return { encodings: this.encodings.map((e) => ({ ...e })) }; },
      async setParameters(p) { this.encodings = p.encodings; },
    });
    const audio = sender("audio");
    const video = sender("video");
    pc.getTransceivers = () => [audio, video].map((s) => ({ direction: "sendrecv", sender: s, receiver: { track: { kind: s.kind } } }));
    pc.stats = { loss: 0, kbps: 2000, frames: 0 };
    pc.getStats = async () => new Map([
      ["l", { type: "remote-inbound-rtp", fractionLost: pc.stats.loss }],
      ["p", { type: "candidate-pair", nominated: true, availableOutgoingBitrate: pc.stats.kbps * 1000 }],
      ["v", { type: "inbound-rtp", kind: "video", framesReceived: pc.stats.frames }],
    ]);
    pc.connectionState = "connected";
    pc.onconnectionstatechange();
    return { audio: () => audio.encodings[0], video: () => video.encodings[0] };
  };
  const settle = () => new Promise((resolve) => { setTimeout(resolve, 0); });

  test("the voice is ahead of the video, and the video shrinks as people come in", async () => {
    const { mesh, pcs } = build();
    await mesh.offerTo("a");
    const a = connect(pcs[0]);
    await settle();
    expect(a.audio().priority).toBe("high");
    expect(a.video().priority).toBe("low");
    const alone = a.video().maxBitrate;
    for (const id of ["b", "c", "d", "e"]) await mesh.offerTo(id);
    await settle();
    expect(a.video().maxBitrate).toBeLessThan(alone);
    mesh.closeAll();
  });

  test("a collapsed line stops the video to that one person, never the voice", async () => {
    const { mesh, weak, pcs } = build();
    await mesh.offerTo("a");
    await mesh.offerTo("b");
    const [a, b] = pcs.map(connect);
    await mesh.sampleQuality();
    pcs[0].stats.kbps = 60;
    await mesh.sampleQuality();
    expect(a.video().active).toBe(false);
    expect(a.audio().active).not.toBe(false);
    expect(b.video().active).toBe(true);
    expect(weak).toEqual([true]);
    mesh.removePeer("a");
    expect(weak).toEqual([true, false]);
    mesh.closeAll();
  });

  test("their video is said to be paused when it stops, and absent when it never came", async () => {
    const { mesh, states, pcs } = build();
    await mesh.offerTo("camera");
    await mesh.offerTo("none");
    pcs.forEach(connect);
    states.length = 0;
    pcs[0].stats.frames = 100;
    for (let i = 0; i < 4; i++) await mesh.sampleQuality();
    expect(states).toContainEqual(["camera", { videoOff: false, videoPaused: true }]);
    expect(states).toContainEqual(["none", { videoOff: true, videoPaused: false }]);
    pcs[0].stats.frames = 130;
    await mesh.sampleQuality();
    expect(states.at(-1)).toEqual(["camera", { videoOff: false, videoPaused: false }]);
    mesh.closeAll();
  });

  test("a lecturer's line that many struggle on sends everyone less", async () => {
    const { mesh, pcs } = build({ lecture: true });
    for (const id of "abcdefghij") await mesh.offerTo(id);
    const all = pcs.map(connect);
    await settle();
    const before = all[0].video().maxBitrate;
    for (const pc of pcs.slice(5)) pc.stats.loss = 0.1;
    await mesh.sampleQuality();
    await settle();
    expect(all[0].video().maxBitrate).toBeLessThan(before);
    mesh.closeAll();
  });

  // A page a lecturer shares goes as pictures (sharedPage.js), and a line with
  // no video on it looks like a bad one.
  test("with no picture to send the lines are not judged, and the camera comes back to all", async () => {
    const { mesh, weak, pcs } = build({ lecture: true });
    await mesh.offerTo("a");
    const a = connect(pcs[0]);
    await mesh.sampleQuality();
    pcs[0].stats.kbps = 60;
    await mesh.sampleQuality();
    expect(a.video().active).toBe(false);
    await mesh.replaceVideoTrack(null);
    await mesh.sampleQuality();
    expect(weak).toEqual([true, false]);
    await mesh.replaceVideoTrack({ kind: "video" });
    expect(a.video().active).toBe(true);
    mesh.closeAll();
  });
});

describe("someone with a microphone and no camera", () => {
  const voiceOnly = { getTracks: () => [{ kind: "audio" }] };

  test("offers a place for video too, or nobody's would reach them", async () => {
    const { mesh, pcs } = build({ withCamera: false });
    mesh.setLocalStream(voiceOnly);
    await mesh.offerTo("p");
    expect(pcs[0].transceivers).toEqual([{ kind: "video", direction: "sendrecv", streams: [voiceOnly] }]);
  });

  test("answering, opens the offer's place for video so a screen can be shared", async () => {
    const { mesh, pcs } = build({ withCamera: false });
    mesh.setLocalStream(voiceOnly);
    await mesh.addCandidate("p", {}); // creates the connection, before the offer
    const video = { direction: "recvonly", receiver: { track: { kind: "video" } }, sender: { setStreams: vi.fn() } };
    pcs[0].getTransceivers = () => [video];
    await mesh.acceptOffer("p", { type: "offer" });
    expect(video.direction).toBe("sendrecv");
    expect(video.sender.setStreams).toHaveBeenCalledWith(voiceOnly);
  });
});

// PRD LIVE-9. The lecturer is connected to everyone, and nobody else to anyone.
describe("a lecture", () => {
  const microphone = { kind: "audio", id: "microphone" };
  const withVoiceSender = (pc) => {
    const sender = { track: microphone, async replaceTrack(track) { this.track = track; } };
    pc.getTransceivers = () => [{ direction: "sendrecv", sender, receiver: { track: { kind: "audio" } } }];
    return sender;
  };
  const lecturer = async (...ids) => {
    const room = build({ withCamera: false, lecture: true });
    room.mesh.setLocalStream({ getTracks: () => [microphone] });
    for (const id of ids) await room.mesh.offerTo(id);
    return room;
  };

  test("each person can be sent another voice, also one who comes in the middle", async () => {
    const { mesh, pcs } = await lecturer("speaker", "listener");
    const [speaker, listener] = pcs.map(withVoiceSender);
    const mix = { kind: "audio", id: "mix" };
    await mesh.sendVoice((id) => (id === "speaker" ? null : mix));
    expect([speaker.track, listener.track]).toEqual([microphone, mix]);
    await mesh.offerTo("late");
    expect(pcs[2].tracks).toEqual([mix]);
    await mesh.sendVoice();
    expect(listener.track).toBe(microphone);
  });

  test("a listener's own microphone goes out when it is added to their stream", async () => {
    const { mesh, pcs } = build({ withCamera: false, lecture: true });
    const tracks = [];
    mesh.setLocalStream({ getTracks: () => tracks });
    await mesh.acceptOffer("lecturer", { type: "offer" });
    const sender = withVoiceSender(pcs[0]);
    sender.track = null;
    tracks.push(microphone);
    await mesh.sendVoice();
    expect(sender.track).toBe(microphone);
    tracks.pop();
    await mesh.sendVoice();
    expect(sender.track).toBe(null);
  });

  test("the page has a channel from the first offer, and the listener is given the one that arrives", async () => {
    const onChannel = vi.fn();
    const { mesh, pcs } = build({ lecture: true, onChannel });
    await mesh.offerTo("listener");
    expect(onChannel).toHaveBeenLastCalledWith("listener", { label: "page", made: "before the offer" });
    await mesh.acceptOffer("lecturer", { type: "offer" });
    pcs[1].ondatachannel({ channel: "theirs" });
    expect(onChannel).toHaveBeenLastCalledWith("lecturer", "theirs");
  });

  test("a meeting has no such channel", async () => {
    const onChannel = vi.fn();
    const { mesh } = build({ onChannel });
    await mesh.offerTo("p");
    expect(onChannel).not.toHaveBeenCalled();
  });

  test("the video is offered only in the codecs asked for", async () => {
    const asked = [];
    const place = (kind) => ({ receiver: { track: { kind } }, setCodecPreferences: (codecs) => asked.push([kind, codecs]) });
    class Pc extends FakePeerConnection { getTransceivers() { return [place("audio"), place("video")]; } }
    const { mesh } = build({ lecture: true, videoCodecs: ["plain"], createConnection: () => new Pc() });
    await mesh.offerTo("p");
    expect(asked).toEqual([["video", ["plain"]]]);
  });
});
