import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { createSfuRoom } from "./sfuRoom";

// LiveKit itself is replaced: what is under test is what the room is told, and
// in what order things are sent.
class FakeStream { constructor(tracks) { this.tracks = tracks; } }
beforeAll(() => vi.stubGlobal("MediaStream", FakeStream));
afterAll(() => vi.unstubAllGlobals());

const names = (list) => Object.fromEntries(list.map((name) => [name, name]));
const RoomEvent = names([
  "ParticipantConnected", "ParticipantDisconnected", "TrackSubscribed", "TrackUnpublished", "TrackMuted", "TrackUnmuted",
  "TrackStreamStateChanged", "ConnectionQualityChanged", "Reconnecting", "Reconnected", "Disconnected", "ParticipantPermissionsChanged",
]);
const DisconnectReason = names(["ROOM_DELETED", "PARTICIPANT_REMOVED", "DUPLICATE_IDENTITY", "SIGNAL_CLOSE"]);

const participant = (identity, publications = {}) => ({
  identity, name: `name of ${identity}`, publications, getTrackPublication: (source) => publications[source],
});
const publication = (id, extra = {}) => ({ isMuted: false, track: { id, mediaStreamTrack: { id }, streamState: "active" }, ...extra });

const build = (others = []) => {
  let room;
  const sent = [];
  class Room {
    constructor() {
      room = this;
      this.handlers = {};
      this.remoteParticipants = new Map(others.map((p) => [p.identity, p]));
      const mine = {};
      this.localParticipant = {
        ...participant("me", mine),
        publishTrack: async (track, { source }) => {
          sent.push([source, track.id]);
          mine[source] = { track, mute: async () => sent.push(["mute", track.id]), unmute: async () => sent.push(["unmute", track.id]) };
          return mine[source];
        },
        unpublishTrack: async (track) => { sent.push(["unpublish", track.id]); },
      };
    }
    on(event, handler) { this.handlers[event] = handler; return this; }
    off(event) { delete this.handlers[event]; }
    async connect() {}
    async disconnect(stopTracks) { sent.push(["disconnect", stopTracks]); this.handlers.Disconnected("CLIENT"); }
  }
  const told = { peers: [], lost: [], weak: [], needed: 0 };
  const sfu = createSfuRoom({
    livekit: {
      Room, RoomEvent, DisconnectReason, ConnectionQuality: names(["Good", "Poor", "Lost"]),
      Track: { Source: names(["Microphone", "Camera", "ScreenShare"]), StreamState: { Paused: "paused" } },
    },
    onPeer: (id, peer) => told.peers.push([id, peer]),
    onPeerLost: (id) => told.lost.push(id),
    onWeak: (weak) => told.weak.push(weak),
    onLost: () => { told.needed += 1; },
  });
  const allow = () => {
    room.localParticipant.permissions = { canPublish: true };
    room.handlers.ParticipantPermissionsChanged?.();
  };
  return { sfu, sent, told, allow, fire: (event, ...args) => room.handlers[event](...args) };
};

const mic = { id: "mic", enabled: true };
const camera = { id: "camera", enabled: true };
const stream = { getAudioTracks: () => [mic], getVideoTracks: () => [camera] };

describe("what we send", () => {
  test("the voice first, then a screen already shared, then the camera", async () => {
    const { sfu, sent } = build();
    await sfu.connect({ url: "u", token: "t", stream, screen: { id: "screen", enabled: true } });
    expect(sent).toEqual([["Microphone", "mic"], ["ScreenShare", "screen"], ["Camera", "camera"]]);
  });

  test("someone muted before the connection is published muted", async () => {
    const { sfu, sent } = build();
    await sfu.connect({ url: "u", token: "t", stream: { getAudioTracks: () => [{ id: "mic", enabled: false }], getVideoTracks: () => [] } });
    expect(sent).toEqual([["Microphone", "mic"], ["mute", "mic"]]);
  });

  test("the mute buttons reach the server", async () => {
    const { sfu, sent } = build();
    await sfu.connect({ url: "u", token: "t", stream });
    sent.length = 0;
    await sfu.setMuted("audio", true);
    await sfu.setMuted("video", false);
    expect(sent).toEqual([["mute", "mic"], ["unmute", "camera"]]);
  });

  test("a share is published beside the camera, and taken down when it ends", async () => {
    const { sfu, sent } = build();
    await sfu.connect({ url: "u", token: "t", stream });
    sent.length = 0;
    await sfu.replaceVideoTrack({ id: "screen", enabled: true }, { screen: true });
    await sfu.replaceVideoTrack(camera);
    expect(sent).toEqual([["ScreenShare", "screen"], ["unpublish", "screen"]]);
  });
});

describe("what the room shows", () => {
  // Nothing draws it, so the library would go on receiving the largest size.
  test("the camera behind a shared page is not received, until the page is gone", () => {
    const { fire, told } = build();
    const asked = [];
    const hidden = publication("v", { isDesired: true, setSubscribed(wanted) { this.isDesired = wanted; asked.push(wanted); } });
    const person = participant("p", { Camera: hidden, ScreenShare: publication("s") });
    fire("TrackSubscribed", {}, {}, person);
    fire("TrackMuted", {}, person);
    delete person.publications.ScreenShare;
    fire("TrackUnpublished", {}, person);
    expect(told.peers.at(-1)[1]).toMatchObject({ screen: false, videoTrack: hidden.track });
    expect(asked).toEqual([false, true]);
  });

  test("people already there, by the id their consent to recording is given under", async () => {
    const { sfu, told } = build([participant("socket-1", { Microphone: publication("a"), Camera: publication("v") })]);
    await sfu.connect({ url: "u", token: "t", stream: null });
    const [id, peer] = told.peers[0];
    expect(id).toBe("socket-1");
    expect(peer).toMatchObject({ label: "name of socket-1", screen: false, videoOff: false, videoPaused: false });
    expect(peer.stream.tracks).toEqual([{ id: "a" }]);
  });

  test("a shared screen is shown in place of the camera", () => {
    const { told, fire } = build();
    fire("ParticipantConnected", participant("p", { Camera: publication("v"), ScreenShare: publication("s") }));
    expect(told.peers[0][1]).toMatchObject({ screen: true, videoTrack: { id: "s" } });
  });

  test("a muted camera is no video; one the server paused is said to be paused", () => {
    const { told, fire } = build();
    fire("TrackMuted", {}, participant("p", { Camera: publication("v", { isMuted: true }) }));
    expect(told.peers[0][1]).toMatchObject({ videoOff: true, videoPaused: false });
    const paused = publication("v");
    paused.track.streamState = "paused";
    fire("TrackStreamStateChanged", {}, "paused", participant("p", { Camera: paused }));
    expect(told.peers[1][1]).toMatchObject({ videoOff: false, videoPaused: true });
  });

  // The recorder's mix swaps its source whenever the stream object changes.
  test("the voice's stream stays the same one until its track changes", () => {
    const { told, fire } = build();
    const person = participant("p", { Microphone: publication("a") });
    fire("ParticipantConnected", person);
    fire("TrackMuted", {}, person);
    expect(told.peers[1][1].stream).toBe(told.peers[0][1].stream);
    person.publications.Microphone = publication("b");
    fire("TrackSubscribed", {}, {}, person);
    expect(told.peers[2][1].stream).not.toBe(told.peers[0][1].stream);
  });
});

// PRD LIVE-9: a listener is admitted with no right to send anything.
describe("speaking in a lecture", () => {
  const voice = { id: "voice", enabled: true };

  test("the voice goes up once the media server knows of the turn, and down when it ends", async () => {
    const { sfu, sent, allow } = build();
    const speaking = sfu.setVoice(voice);
    await Promise.resolve();
    expect(sent).toEqual([]);
    allow();
    await speaking;
    await sfu.setVoice(null);
    expect(sent).toEqual([["Microphone", "voice"], ["unpublish", "voice"]]);
  });

  test("a turn that ended before that sends nothing, and is no failure", async () => {
    const { sfu, sent, allow } = build();
    const speaking = sfu.setVoice(voice);
    await sfu.setVoice(null);
    allow();
    await speaking;
    expect(sent).toEqual([["unpublish", "voice"]]);
  });

  test("a voice sent with a new admission is taken down like any other", async () => {
    const { sfu, sent } = build();
    await sfu.connect({ url: "u", token: "t", stream: { getAudioTracks: () => [voice], getVideoTracks: () => [] } });
    await sfu.setVoice(null);
    expect(sent).toEqual([["Microphone", "voice"], ["unpublish", "voice"]]);
  });
});

describe("losing the media server", () => {
  test("a new admission is asked for", () => {
    const { sfu, told, fire } = build();
    fire("Disconnected", "SIGNAL_CLOSE");
    expect(told.needed).toBe(1);
    expect(sfu.isOpen()).toBe(false);
  });

  test("but not when our own server put us out, or when we left", async () => {
    const removed = build();
    removed.fire("Disconnected", "ROOM_DELETED");
    expect(removed.told.needed).toBe(0);
    const left = build();
    await left.sfu.close();
    expect(left.told.needed).toBe(0);
    expect(left.sent).toEqual([["disconnect", false]]);
  });
});
