import { AUDIO_ENCODING, LEVELS, createGovernor, readStats, videoEncoding } from "./mediaQuality";

// The peer-to-peer bookkeeping for a room, deliberately free of React and of
// the browser's WebRTC globals: the connection factory and the signalling
// transport are both injected. That is what makes the parts of this feature
// that actually broke — candidate ordering, peer replacement, teardown —
// testable without a browser or a camera.

// `log` is injected like everything else here, and defaults to a no-op so the
// tests stay silent. What it buys: useVideoRoom traces the SIGNALLING — which
// messages crossed the socket — but the mesh's own state was invisible, and a
// call that connects at the socket level and still shows a black tile fails
// entirely inside this file. Which peers exist, whether a description landed,
// how many candidates were buffered and what the connection state settled on are
// the four things anyone diagnosing that asks for, and none of them could be
// answered without a breakpoint.
//
// Deliberately NOT per candidate: they arrive in bursts of dozens per peer, so a
// line each would bury the four events that matter. The buffered ones are
// reported as a count when they are replayed, and individually only when one is
// rejected — which is rare and worth seeing.
//
// Two things it does on its own once people are connected. It fits what is sent
// to the room and to the line (mediaQuality.js — less video as the room grows,
// and none at all before a voice breaks up). And it repairs a connection that
// was lost, for as long as the room says that person is still in it.

// How long after a connection drops it is negotiated again, and again after
// that; the last repeats. The first wait is for ICE, which often recovers alone.
const RETRY_MS = [3_000, 4_000, 8_000, 15_000, 30_000];

export const createPeerMesh = ({
  createConnection, emit, onStream, onPeerLost,
  // (peerId, { reconnecting?, videoPaused? }) — what their tile should say
  onPeerState = () => {},
  // Whether our own line is too weak to send video to somebody
  onWeak = () => {},
  log = () => {},
}) => {
  // socketId -> { pc, pending: RTCIceCandidate[], remoteReady: boolean,
  //               offerer: boolean, retries: number, retryTimer, governor,
  //               tuning: Promise, framesReceived, still }
  const peers = new Map();
  let localStream = null;
  // The video actually being SENT, when it differs from the stream's own camera
  // track — a shared screen, or null for "sending nothing". undefined means "the
  // camera, as the stream has it". Kept here so a peer that arrives in the middle
  // of a share is given the screen, not the presenter's face.
  let outgoingVideo;
  let sharingScreen = false;
  let weak = false;

  const setLocalStream = (stream) => {
    localStream = stream;
    outgoingVideo = undefined;
    sharingScreen = false;
  };

  const attachLocalMedia = (pc, offering) => {
    if (localStream) {
      const tracks = localStream.getTracks();
      for (const track of tracks) {
        if (track.kind === "video" && outgoingVideo !== undefined) {
          // A sender with no track still needs a SENDING transceiver, or a later
          // replaceTrack has nothing to put the camera back on.
          if (outgoingVideo) pc.addTrack(outgoingVideo, localStream);
          else pc.addTransceiver("video", { direction: "sendrecv", streams: [localStream] });
          continue;
        }
        pc.addTrack(track, localStream);
      }
      // With no camera, or no microphone, a place for one all the same: without
      // it an offer has no such section, so the others' video could not arrive —
      // and there would be nothing to put a shared screen on. Only in an offer;
      // an answer fills the places the offer made (openSendingPlaces).
      if (offering) {
        for (const kind of ["audio", "video"]) {
          if (tracks.some((track) => track.kind === kind)) continue;
          pc.addTransceiver(kind, { direction: "sendrecv", streams: [localStream] });
        }
      }
      log(`attached ${tracks.length} local track(s)${outgoingVideo !== undefined ? " (video overridden)" : ""}`);
      return;
    }
    log("no local stream — adding receive-only transceivers");
    // No camera or microphone — the user was denied, has no device, or it is
    // busy. Receive-only transceivers are what let them still watch and listen:
    // without them the offer carries no media sections at all, so the other
    // side would answer with nothing and the tile would stay black.
    pc.addTransceiver("video", { direction: "recvonly" });
    pc.addTransceiver("audio", { direction: "recvonly" });
  };

  // Reuses an existing connection rather than replacing it. The previous code
  // built a fresh RTCPeerConnection whenever an offer arrived, dropping the old
  // one into the map unclosed — a leaked connection holding a leaked camera
  // track for as long as the page lived.
  const ensurePeer = (peerId, { offering = false } = {}) => {
    const existing = peers.get(peerId);
    if (existing) return existing;

    log(`${peerId}: new connection`);
    const pc = createConnection();
    const entry = {
      pc, pending: [], remoteReady: false, offerer: offering, retries: 0, retryTimer: null,
      governor: createGovernor(), tuning: Promise.resolve(), framesReceived: 0, still: 0,
    };
    attachLocalMedia(pc, offering);

    pc.ontrack = (event) => {
      // A track can arrive with no stream attached to it. ParticipantGrid skips
      // a tile whose stream is falsy, so passing it on produced a permanently
      // black square with nothing logged anywhere to say why — indistinguishable
      // from a peer whose camera is off.
      const stream = event.streams?.[0];
      if (!stream) {
        log(`${peerId}: ⚠ ${event.track?.kind ?? "unknown"} track arrived with no stream — ignoring`);
        return;
      }
      log(`${peerId}: ← remote ${event.track?.kind ?? "media"} track`);
      onStream(peerId, stream);
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) emit("ice-candidate", { to: peerId, candidate: event.candidate });
    };

    pc.onconnectionstatechange = () => {
      // Logged for EVERY state, including the ones that are not acted on.
      // "disconnected" not settling back to "connected" is the signature of a
      // call that is about to go quiet, and it was previously the one thing this
      // handler deliberately ignored — so it left no trace at all.
      log(`${peerId}: connection state → ${pc.connectionState}`);
      // Our own close() re-enters here after the peer was forgotten.
      if (peers.get(peerId) !== entry) return;
      if (pc.connectionState === "connected") {
        clearTimeout(entry.retryTimer);
        entry.retryTimer = null;
        entry.retries = 0;
        onPeerState(peerId, { reconnecting: false });
        tune(peerId, entry);
      } else if (["disconnected", "failed"].includes(pc.connectionState)) {
        // The tile stays: whether they are in the room is the server's to say
        // (USER_LEFT), and until it does the connection is worth repairing.
        onPeerState(peerId, { reconnecting: true });
        scheduleRetry(peerId, entry);
      } else if (pc.connectionState === "closed") {
        onPeerLost(peerId);
      }
    };

    peers.set(peerId, entry);
    tuneAll();
    return entry;
  };

  // Negotiate the path again on the connection that exists. Only the side that
  // made the first offer does, or both would offer at once and neither be
  // answered; the other side answers it like any offer.
  const scheduleRetry = (peerId, entry) => {
    if (!entry.offerer || entry.retryTimer) return;
    const wait = RETRY_MS[Math.min(entry.retries, RETRY_MS.length - 1)];
    entry.retryTimer = setTimeout(async () => {
      entry.retryTimer = null;
      if (peers.get(peerId) !== entry || entry.pc.connectionState === "connected") return;
      entry.retries += 1;
      log(`${peerId}: reconnecting, attempt ${entry.retries}`);
      try {
        const offer = await entry.pc.createOffer({ iceRestart: true });
        await entry.pc.setLocalDescription(offer);
        emit("offer", { to: peerId, offer });
      } catch (err) {
        log(`${peerId}: ⚠ could not renegotiate — ${err?.message ?? err}`);
      }
      if (peers.get(peerId) === entry) scheduleRetry(peerId, entry);
    }, wait);
  };

  const forget = (peerId, entry) => {
    clearTimeout(entry.retryTimer);
    // Delete first: close() fires onconnectionstatechange, and the map lookup
    // there is what stops it looping back into removal.
    peers.delete(peerId);
    entry.pc.close();
  };

  const encode = async (sender, encoding) => {
    const params = sender?.getParameters?.();
    if (!params?.encodings?.length) return; // not negotiated yet
    Object.assign(params.encodings[0], encoding);
    await sender.setParameters(params);
  };

  // One at a time per connection: parameters read before another change was
  // applied are refused.
  const tune = (peerId, entry) => {
    entry.tuning = entry.tuning.then(async () => {
      if (peers.get(peerId) !== entry) return;
      try {
        await encode(findSender(entry.pc, "audio"), AUDIO_ENCODING);
        await encode(findSender(entry.pc, "video"), videoEncoding({
          peers: peers.size, level: entry.governor.level(), screen: sharingScreen,
        }));
      } catch (err) {
        log(`${peerId}: ⚠ could not set the encoding — ${err?.message ?? err}`);
      }
    });
    return entry.tuning;
  };

  const tuneAll = () => Promise.all([...peers].map(([peerId, entry]) => tune(peerId, entry)));

  const setWeak = () => {
    const now = [...peers.values()].some((entry) => entry.governor.level() === LEVELS.OFF);
    if (now !== weak) onWeak(weak = now);
  };

  // Their video, when nothing of it arrived in three samples running. Never a
  // frame: they have no camera. Some, and then none: it was stopped — most often
  // to save their voice — and a frozen face should not pretend otherwise.
  const noticeStill = (peerId, entry, frames) => {
    const wasStill = entry.still >= 3;
    entry.still = frames > entry.framesReceived ? 0 : entry.still + 1;
    entry.framesReceived = frames;
    const isStill = entry.still >= 3;
    if (isStill !== wasStill) {
      onPeerState(peerId, { videoOff: isStill && frames === 0, videoPaused: isStill && frames > 0 });
    }
  };

  const samplePeer = async (peerId, entry) => {
    if (entry.pc.connectionState !== "connected") return;
    try {
      const sample = readStats(await entry.pc.getStats());
      if (peers.get(peerId) !== entry) return;
      noticeStill(peerId, entry, sample.framesReceived ?? 0);
      const before = entry.governor.level();
      const level = entry.governor.sample(sample);
      if (level === before) return;
      log(`${peerId}: video level ${before} → ${level}`);
      await tune(peerId, entry);
    } catch (err) {
      log(`${peerId}: ⚠ could not read the connection's state — ${err?.message ?? err}`);
    }
  };

  // Candidates start flowing the moment a description is set, so they routinely
  // overtake the offer or answer that gives them somewhere to land. Anything
  // that arrives early is held and replayed, instead of being dropped by an
  // optional-chained lookup or throwing against a peer with no remote
  // description — which is how connections used to fail with nothing to show.
  const flushPending = async (peerId, entry) => {
    const queued = entry.pending;
    entry.pending = [];
    if (queued.length === 0) return;

    let rejected = 0;
    for (const candidate of queued) {
      try {
        await entry.pc.addIceCandidate(candidate);
      } catch (err) {
        // One malformed candidate must not abort the rest of the batch — but
        // swallowing it in silence is how a peer that never connects gives up
        // nothing to look at. Every candidate failing is a real diagnosis; the
        // old bare `catch {}` made it look identical to every one succeeding.
        rejected++;
        log(`${peerId}: ⚠ buffered candidate rejected — ${err?.message ?? err}`);
      }
    }
    log(`${peerId}: replayed ${queued.length} buffered candidate(s)${rejected ? `, ${rejected} rejected` : ""}`);
  };

  const acceptRemoteDescription = async (peerId, entry, description) => {
    await entry.pc.setRemoteDescription(description);
    entry.remoteReady = true;
    log(`${peerId}: remote ${description?.type ?? "description"} applied`);
    await flushPending(peerId, entry);
  };

  // The sender that carries our video (or audio) to one peer.
  //
  // Found through the transceiver rather than by `sender.track.kind`: after a
  // replaceTrack(null) the sender's track IS null, so that lookup stopped finding
  // it and the camera could never be put back. The transceiver's receiver keeps
  // a track of the right kind whatever is being sent. Receive-only transceivers
  // (we joined with no camera) send nothing, so they are not candidates.
  const findSender = (pc, kind) => {
    const transceiver = pc.getTransceivers?.().find((t) =>
      t.direction !== "recvonly" && t.direction !== "inactive" &&
      (t.sender?.track?.kind === kind || t.receiver?.track?.kind === kind));
    if (transceiver) return transceiver.sender;
    return pc.getSenders?.().find((s) => s.track?.kind === kind) ?? null;
  };

  // Answering: a place in the offer that we have no track for is answered
  // "receive only", and could never carry anything of ours. Opened for sending,
  // so someone with no camera can still share their screen.
  const openSendingPlaces = (pc) => {
    if (!localStream) return;
    for (const transceiver of pc.getTransceivers?.() ?? []) {
      if (transceiver.direction !== "recvonly") continue;
      transceiver.direction = "sendrecv";
      transceiver.sender.setStreams?.(localStream);
      if (outgoingVideo && transceiver.receiver?.track?.kind === "video") {
        transceiver.sender.replaceTrack(outgoingVideo)
          .catch((err) => log(`⚠ could not send the shared screen — ${err?.message ?? err}`));
      }
    }
  };

  // Swap the video every peer is receiving, without renegotiating.
  //
  // RTCRtpSender.replaceTrack is what makes screen sharing a button rather than a
  // reconnection: the transceiver, the SDP and the ICE state all stay as they
  // are, and only the bytes change. Tearing the peers down and rebuilding them —
  // the obvious alternative — would drop everyone's audio for the length of a
  // handshake, every time somebody shared a screen or stopped.
  //
  // Returns the count so the caller can tell "nobody is connected yet" (in which
  // case the new track is remembered in outgoingVideo and attached to the next
  // peer that arrives) from "this did nothing".
  const replaceVideoTrack = async (track, { screen = false } = {}) => {
    outgoingVideo = track;
    sharingScreen = screen;
    let replaced = 0;
    for (const [peerId, entry] of peers) {
      const sender = findSender(entry.pc, "video");
      // A peer with no video sender is one we joined with no camera at all — its
      // transceiver is recvonly, and there is nothing to replace.
      if (!sender) continue;
      try {
        await sender.replaceTrack(track);
        replaced++;
      } catch (err) {
        log(`${peerId}: ⚠ could not replace the video track — ${err?.message ?? err}`);
      }
    }
    log(`replaced the outgoing video track on ${replaced} peer(s)`);
    await tuneAll();
    return replaced;
  };

  return {
    setLocalStream,
    replaceVideoTrack,

    // We are an existing member and someone new arrived: we make the offer.
    // Only existing members are notified, so both sides never offer at once.
    offerTo: async (peerId) => {
      const entry = ensurePeer(peerId, { offering: true });
      const offer = await entry.pc.createOffer();
      await entry.pc.setLocalDescription(offer);
      log(`${peerId}: offering`);
      emit("offer", { to: peerId, offer });
    },

    acceptOffer: async (peerId, offer) => {
      const entry = ensurePeer(peerId);
      await acceptRemoteDescription(peerId, entry, offer);
      openSendingPlaces(entry.pc);
      const answer = await entry.pc.createAnswer();
      await entry.pc.setLocalDescription(answer);
      emit("answer", { to: peerId, answer });
    },

    acceptAnswer: async (peerId, answer) => {
      const entry = peers.get(peerId);
      if (!entry) {
        // Not an error — a peer that left between our offer and their answer —
        // but silently discarding a description is worth a line when the
        // question being asked is "why did this tile never appear".
        log(`${peerId}: answer for an untracked peer — ignored`);
        return;
      }
      await acceptRemoteDescription(peerId, entry, answer);
    },

    addCandidate: async (peerId, candidate) => {
      // ensurePeer, not get: a candidate arriving before the offer is the
      // normal case, and it has to be kept.
      const entry = ensurePeer(peerId);
      if (!entry.remoteReady) {
        entry.pending.push(candidate);
        return;
      }
      try {
        await entry.pc.addIceCandidate(candidate);
      } catch (err) {
        // Not fatal to the connection, but see flushPending: a rejection that
        // leaves no trace is the same as no rejection when something is wrong.
        log(`${peerId}: ⚠ candidate rejected — ${err?.message ?? err}`);
      }
    },

    removePeer: (peerId) => {
      const entry = peers.get(peerId);
      if (!entry) return;
      log(`${peerId}: removed`);
      forget(peerId, entry);
      setWeak();
      tuneAll();
    },

    closeAll: () => {
      if (peers.size > 0) log(`closing all ${peers.size} peer(s)`);
      for (const [peerId, entry] of [...peers]) forget(peerId, entry);
      setWeak();
    },

    /** Look at every connection once and fit what it is sent. Called every second or two. */
    sampleQuality: async () => {
      await Promise.all([...peers].map(([peerId, entry]) => samplePeer(peerId, entry)));
      setWeak();
    },

    peerCount: () => peers.size,
    hasPeer: (peerId) => peers.has(peerId),
  };
};
