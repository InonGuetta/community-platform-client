import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { io } from "socket.io-client";
import { createPeerMesh } from "./peerMesh";
import { createSfuRoom } from "./sfuRoom";
import { SAMPLE_MS } from "./mediaQuality";
import { openDevices } from "./mediaCapture";
import { describeMediaError, mediaDevicesUnavailable } from "./mediaErrors";
import { toggleTrackKind, hasTrackKind } from "./mediaToggles";
import { NO_STAGE, peopleToCall, placeOf, voicesToPassOn } from "./lecture";
import { createVoiceRelay } from "./voiceRelay";
import { createPageSender, showPages, watchPage } from "./sharedPage";
import { useSpeakingTurn } from "./useSpeakingTurn";
import { SOCKET_EVENTS, SOCKET_LIFECYCLE } from "../../../utilities/socketEvents";
import { logger } from "../../../utilities/logger";
import { selectUser } from "../../../store/selectors/authSelectors";
import { sessionsApi } from "../../../api/sessionsApi";
import { messageForError } from "../../../utilities/apiError";
import { createAudioMix, createPartUploader, createRecorder, pickRecordingType } from "./sessionRecorder";
// Messages are worded when they are set, through i18n.t rather than the hook's
// t: the room's effects must never re-run for a language switch — that would drop the camera and the socket.
import i18n from "../../../i18n/i18n";

const DEFAULT_ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

// STUN alone cannot get through symmetric NAT — corporate networks and some
// mobile carriers — where the only remedy is a TURN relay. Configurable so that
// adding one is a deployment change rather than a code change. Set
// VITE_ICE_SERVERS to a JSON array to override.
const ICE_SERVERS = (() => {
  const raw = import.meta.env.VITE_ICE_SERVERS;
  if (!raw) return DEFAULT_ICE_SERVERS;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_ICE_SERVERS;
  } catch {
    logger.warn("[VideoRoom] VITE_ICE_SERVERS is not valid JSON — using the default STUN server");
    return DEFAULT_ICE_SERVERS;
  }
})();

// Without the packets that repeat the picture in case some are lost. To fifty
// people they were a quarter of the lecturer's upload, and a lost packet is
// asked for again in a tenth of a second.
const lectureVideoCodecs = () =>
  RTCRtpReceiver.getCapabilities?.("video")?.codecs.filter((codec) => !/\/(red|ulpfec|flexfec)/i.test(codec.mimeType)) ?? null;

// Between asking for a new admission after the media server was lost.
const MEDIA_RETRY_MS = 3000;

// What the room is told when nothing is being recorded (the server's
// recordingStatePayload(null)).
export const NOT_RECORDING = { active: false, recordingId: null, hostSocketId: null, consented: [], declined: [] };

// Answers that retrying a part cannot change: the recording is gone, closed,
// or not this user's. The uploader stops on them rather than retrying forever.
const isFinalUploadError = (err) => [403, 404, 409].includes(err?.response?.status);

const reportMediaFailure = (what) => (err) => logger.error(`[VideoRoom] ${what} failed:`, err?.message);

/**
 * @param {object} args
 * @param {string} args.roomToken
 * @param {() => void} args.onEnd
 * @param {number | null} [args.sessionId]
 * @param {boolean} [args.lecture]  only the host is seen and heard (PRD LIVE-9)
 * @param {boolean} [args.isHost]
 */
export const useVideoRoom = ({ roomToken, onEnd, sessionId = null, lecture = false, isHost = false }) => {
  // Someone who came to a lecture to listen: they join with nothing to send.
  const listening = lecture && !isHost;
  // Who this is — the chat marks their own messages by it.
  const user = useSelector(selectUser);
  const [streams, setStreams] = useState([]);
  const [connected, setConnected] = useState(false);
  const [mediaError, setMediaError] = useState(null);
  const [roomError, setRoomError] = useState(null);
  // Our own line cannot carry our video everywhere, or at all.
  const [networkWeak, setNetworkWeak] = useState(false);
  const [serverLost, setServerLost] = useState(false);
  // Mirrors of the tracks' own `enabled` flags. The track is the truth; these
  // exist because React cannot re-render on a property of a MediaStreamTrack.
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  // Whether there is a device to control at all. Separate from the two above
  // because "muted" and "you have no microphone" are different things to show,
  // and conflating them is how a user with no microphone was shown an enabled,
  // unmuted-looking button that did nothing when pressed.
  const [hasMic, setHasMic] = useState(false);
  const [hasCamera, setHasCamera] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [messages, setMessages] = useState([]);
  // A lecture's stage, as the server says it, and everyone in the room:
  // listeners are not connected to each other, so no stream speaks for them.
  const [stage, setStage] = useState(NO_STAGE);
  const [people, setPeople] = useState([]); // [{ id, name }]
  // Recording (PRD REC-1). `recording` is what the server says about the room
  // — who is recorded, who declined; the rest is this browser's own recorder,
  // which only the host has.
  const [recording, setRecording] = useState(NOT_RECORDING);
  const [mySocketId, setMySocketId] = useState(null);
  const [recorderStatus, setRecorderStatus] = useState(null); // "starting" | "recording" | "saving" | null
  const [pendingParts, setPendingParts] = useState(0);
  const [recordNotice, setRecordNotice] = useState(null); // { severity, text }
  const recorderRef = useRef(null); // { sessionId, recordingId, mix, uploader, recorder }

  const socketRef = useRef(null);
  // The room's media: a mesh, until the server admits us to a media server
  // (MEDIA_ACCESS) — then sfuRef holds that, and the mesh stays empty.
  const meshRef = useRef(null);
  const sfuRef = useRef(null);
  const localStreamRef = useRef(null);
  // The camera track, kept aside while a screen is being shared so that stopping
  // the share can put it back. Without it, ending a share leaves every peer
  // receiving a track that has ended — a frozen last frame rather than a face.
  const cameraTrackRef = useRef(null);
  const screenTrackRef = useRef(null);
  // A lecturer's only: passing the speakers' voices on, and sharing a page.
  const relayRef = useRef(null);
  const pagesRef = useRef(null);
  const stopWatchingRef = useRef(null);

  // Held in a ref and read at call time, so the room's lifecycle does not
  // depend on the parent memoising this. It used to sit in the effect's
  // dependency array, which meant any re-render of the page tore the room down
  // — stopping the camera, dropping the socket and closing every peer — and
  // rebuilt it, re-prompting for permission.
  const onEndRef = useRef(onEnd);
  useEffect(() => {
    onEndRef.current = onEnd;
  }, [onEnd]);

  useEffect(() => {
    if (!roomToken) return undefined;

    // Everything above describes ONE room. Moving to another without unmounting
    // used to carry the previous room's chat, errors and a "sharing" button
    // that no longer matched any track. Each room starts from the same state a
    // fresh mount would.
    setStreams([]);
    setMessages([]);
    setSharing(false);
    setMicOn(true);
    setCameraOn(true);
    setHasMic(false);
    setHasCamera(false);
    setMediaError(null);
    setRoomError(null);
    setNetworkWeak(false);
    setServerLost(false);
    setRecording(NOT_RECORDING);
    setStage(NO_STAGE);
    setPeople([]);

    let cancelled = false;
    const socket = io("/", { path: "/socket.io", autoConnect: false });
    socketRef.current = socket;

    const patchStream = (id, patch) =>
      setStreams((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    const upsertStream = (id, patch) =>
      setStreams((prev) => (prev.some((s) => s.id === id)
        ? prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
        : [...prev, { id, ...patch }]));
    const dropStream = (id) => setStreams((prev) => prev.filter((s) => s.id !== id));
    const dropRemoteStreams = () => setStreams((prev) => prev.filter((s) => s.id === "local"));

    // socket id → display name, as the server says it. In a lecture this is
    // everyone in the room.
    const names = new Map();
    let hosts = [];
    // How this room's media travels. The server says it before anything else.
    let throughServer = false;

    const pages = lecture && !listening ? createPageSender() : null;
    pagesRef.current = pages;
    const mesh = createPeerMesh({
      lecture,
      onChannel: (peerId, channel) => {
        pages?.add(channel);
        // Only a lecturer's page is anybody's to draw.
        if (hosts.includes(peerId)) showPages(channel, (page) => patchStream(peerId, { page }), reportMediaFailure("shared page"));
      },
      videoCodecs: lecture ? lectureVideoCodecs() : null,
      createConnection: () => new RTCPeerConnection({ iceServers: ICE_SERVERS }),
      emit: (event, payload) => {
        // Names and peer ids only, never the SDP or the candidate itself: they
        // are kilobytes each, they arrive in bursts, and they describe the
        // user's network. What matters when a room fails to connect is the
        // ORDER of the handshake, which the names alone show.
        logger.debug(`[socket] → ${event}`, payload?.to ?? "");
        socket.emit(event, payload);
      },
      onStream: (peerId, stream) => upsertStream(peerId, { stream, label: names.get(peerId) ?? null }),
      onPeerState: patchStream,
      onWeak: setNetworkWeak,
      onPeerLost: (peerId) => {
        dropStream(peerId);
        meshRef.current?.removePeer(peerId);
      },
      // Interleaved with the [socket] lines above and below, so the console
      // reads as one story: the message that crossed the wire, then what the
      // mesh did about it. Same debug level, so it is stripped from the
      // production bundle at build time along with everything else here.
      log: (message) => logger.debug(`[mesh] ${message}`),
    });
    meshRef.current = mesh;
    // Nothing to do while the media goes through a server: the mesh is empty.
    const sampling = setInterval(() => { if (mesh.peerCount() > 0) mesh.sampleQuality(); }, SAMPLE_MS);

    // The media server, when this deployment has one. No falling back to the
    // mesh if it cannot be reached: the others are on the server, and a room
    // split in two halves that cannot hear each other is worse than a notice.
    let mediaRetry = null;
    const askAgain = () => {
      if (cancelled) return;
      setServerLost(true);
      clearTimeout(mediaRetry);
      // Joining a room we are already in is answered with a new admission. While
      // the socket is down there is nobody to ask; its return joins anyway.
      mediaRetry = setTimeout(() => {
        if (socket.connected) socket.emit(SOCKET_EVENTS.JOIN_ROOM, { roomToken });
      }, MEDIA_RETRY_MS);
    };
    const closeSfu = () => {
      clearTimeout(mediaRetry);
      const open = sfuRef.current;
      sfuRef.current = null;
      open?.close().catch(() => {});
    };
    const enterSfu = async ({ url, token }) => {
      // Still there: the socket came back, the media never left.
      if (sfuRef.current?.isOpen()) return;
      let sfu = null;
      try {
        const livekit = await import("livekit-client");
        if (cancelled || sfuRef.current?.isOpen()) return;
        dropRemoteStreams();
        sfu = createSfuRoom({
          livekit,
          onPeer: upsertStream,
          onPeerLost: dropStream,
          onWeak: setNetworkWeak,
          onLost: () => { dropRemoteStreams(); askAgain(); },
          log: (message) => logger.debug(`[sfu] ${message}`),
        });
        sfuRef.current = sfu;
        await sfu.connect({ url, token, stream: localStreamRef.current, screen: screenTrackRef.current });
        if (!cancelled && sfuRef.current === sfu) setServerLost(false);
      } catch (err) {
        // Closed by us while it was connecting: not a failure.
        if (cancelled || (sfu && sfuRef.current !== sfu)) return;
        logger.error("[VideoRoom] the media server could not be reached:", err?.message);
        closeSfu();
        askAgain();
      }
    };

    // Signalling failures are reported rather than thrown: an unhandled
    // rejection here would leave the room half-built with nothing on screen.
    const guard = (label) => (err) => logger.error(`[VideoRoom] ${label} failed:`, err);

    // Every inbound event is traced before its handler runs, so the console
    // shows the handshake as a sequence. Mirrors the server's own socket
    // tracing, which uses the same ← / → notation.
    const on = (event, handler) =>
      socket.on(event, (payload) => {
        logger.debug(`[socket] ← ${event}`, payload?.from ?? payload?.socketId ?? "");
        handler(payload);
      });

    // Joining on every "connect" covers the first connection and every
    // automatic reconnect alike. It used to be emitted once, inside the camera
    // callback, so a brief network drop left the user silently outside the room
    // while their screen still looked perfectly normal.
    //
    // `recovered` means the server restored this very connection: same id, same
    // room, and nobody was told we were away. The media, which does not go over
    // the socket, was never touched. Otherwise we come back as someone new, and
    // everyone opens a fresh connection to us — so the old ones go first.
    let previousId;
    socket.on(SOCKET_LIFECYCLE.CONNECT, () => {
      if (!socket.recovered) {
        mesh.closeAll();
        closeSfu();
        dropRemoteStreams();
        names.clear();
        hosts = [];
        setStage(NO_STAGE);
      }
      logger.info(`[socket] connected as ${socket.id}`);
      setMySocketId(socket.id);
      setRoomError(null);
      setConnected(true);
      // previousId: the server takes the tile of who we were away at once.
      socket.emit(SOCKET_EVENTS.JOIN_ROOM, { roomToken, previousId });
      previousId = socket.id;
    });

    // A handshake refused by the server (no cookie, expired token) fires this
    // and nothing else — without it the room simply stayed blank with no
    // indication anywhere of why.
    socket.on(SOCKET_LIFECYCLE.CONNECT_ERROR, (err) =>
      logger.error(`[socket] connection refused: ${err.message}`)
    );

    socket.on(SOCKET_LIFECYCLE.DISCONNECT, (reason) => {
      logger.info(`[socket] disconnected (${reason})`);
      setConnected(false);
      // The media is left alone: it does not go over the socket, and people
      // usually still hear each other through a drop this short. What becomes
      // of it is decided when the socket is back (CONNECT, above) — except when
      // the server itself put us out, which nothing will reconnect.
      if (reason === "io server disconnect") {
        mesh.closeAll();
        closeSfu();
        dropRemoteStreams();
      }
    });

    // Closing the tab or reloading it says so. The server would otherwise wait
    // for a connection that is not coming back, and the room would see a frozen
    // tile meanwhile.
    const onPageHide = () => socket.disconnect();
    window.addEventListener("pagehide", onPageHide);

    on(SOCKET_EVENTS.MEDIA_ACCESS, (access) => {
      throughServer = access?.mode === "sfu";
      if (throughServer) enterSfu(access);
    });

    // A lecture: whoever is new, or the lecturer who has just come, is told who
    // is there; the rest hear of each arrival. Either way the lecturer calls
    // whoever they are not connected to yet.
    const updatePeople = () => {
      if (!lecture) return;
      setPeople([...names].map(([id, name]) => ({ id, name })));
      if (throughServer) return;
      for (const id of peopleToCall({ me: socket.id, hosts, people: [...names.keys()] })) {
        if (!mesh.hasPeer(id)) mesh.offerTo(id).catch(guard("offer"));
      }
    };
    on(SOCKET_EVENTS.STAGE_STATE, ({ people: there, ...state }) => {
      if (there) {
        names.clear();
        for (const { socketId, displayName } of there) names.set(socketId, displayName);
      }
      hosts = state.hosts;
      setStage(state);
      updatePeople();
    });

    on(SOCKET_EVENTS.USER_JOINED, ({ socketId, displayName }) => {
      names.set(socketId, displayName);
      if (lecture) updatePeople();
      else if (!throughServer) mesh.offerTo(socketId).catch(guard("offer"));
    });
    on(SOCKET_EVENTS.OFFER, ({ from, displayName, offer }) => {
      names.set(from, displayName);
      mesh.acceptOffer(from, offer).catch(guard("answer"));
    });
    on(SOCKET_EVENTS.ANSWER, ({ from, answer }) => mesh.acceptAnswer(from, answer).catch(guard("accept answer")));
    on(SOCKET_EVENTS.ICE_CANDIDATE, ({ from, candidate }) => mesh.addCandidate(from, candidate).catch(guard("candidate")));

    on(SOCKET_EVENTS.USER_LEFT, ({ socketId }) => {
      names.delete(socketId);
      dropStream(socketId);
      mesh.removePeer(socketId);
      updatePeople();
    });

    // The sender's own message comes back from the server too, so everyone —
    // including whoever typed it — renders the same list in the same order. No
    // optimistic local copy, and therefore nothing to reconcile when the two
    // orders disagree.
    on(SOCKET_EVENTS.CHAT_MESSAGE, (message) => setMessages((prev) => [...prev, message]));

    // Who is being recorded. A host still recording that hears the room is NOT
    // being recorded by it — its connection dropped and the server forgot —
    // announces the recording again; the server restores everyone's answers.
    on(SOCKET_EVENTS.RECORDING_STATE, (state) => {
      setRecording(state?.active ? state : NOT_RECORDING);
      const mine = recorderRef.current;
      if (mine && (!state?.active || state.hostSocketId !== socket.id)) {
        socket.emit(SOCKET_EVENTS.RECORDING_STARTED, { recordingId: mine.recordingId });
      }
    });

    on(SOCKET_EVENTS.SESSION_ENDED, () => onEndRef.current?.());
    on(SOCKET_EVENTS.JOIN_ERROR, ({ message }) => {
      logger.warn(`[VideoRoom] join refused: ${message}`);
      // The server's message is English prose for the log above; the screen
      // says its own.
      setRoomError(i18n.t("sessions:notices.cannotJoin"));
    });
    on(SOCKET_EVENTS.SESSION_ERROR, ({ message }) => {
      logger.warn(`[VideoRoom] session error: ${message}`);
      setRoomError(i18n.t("sessions:notices.actionFailed"));
    });

    // Media first, then connect: an offer must not arrive before we know
    // whether there are local tracks to attach to the connection.
    const start = async () => {
      if (listening) {
        // Nobody is asked for a camera and a microphone they came without.
      } else if (mediaDevicesUnavailable()) {
        if (!cancelled) setMediaError(describeMediaError(null, { secureContext: window.isSecureContext }));
      } else {
        const { stream, missing, error } = await openDevices(navigator.mediaDevices);
        if (cancelled) {
          stream?.getTracks().forEach((track) => track.stop());
          return;
        }
        // Neither is not fatal: the room is still joined, just without anything
        // to send. For a lecture platform, listening is a way to attend. One of
        // the two is joined with, and the notice says which is missing.
        if (error) setMediaError(describeMediaError(error, { secureContext: window.isSecureContext }));
        else if (missing) setMediaError(i18n.t(missing === "video" ? "sessions:media.audioOnly" : "sessions:media.videoOnly"));
        if (stream) {
          localStreamRef.current = stream;
          cameraTrackRef.current = stream.getVideoTracks()[0] ?? null;
          // Read from the stream that actually arrived: the controls describe
          // what is really there.
          setHasMic(hasTrackKind(stream, "audio"));
          setHasCamera(hasTrackKind(stream, "video"));
        }
      }
      if (cancelled) return;
      // An empty stream when there is no device: it still names us to the others,
      // who then see a person with no camera rather than nobody.
      const local = localStreamRef.current ?? new MediaStream();
      localStreamRef.current = local;
      mesh.setLocalStream(local);
      // No picture of theirs, ever: nothing to fit to their line, or to say is too weak for it.
      if (listening) mesh.replaceVideoTrack(null);
      if (!listening) upsertStream("local", { stream: local, label: i18n.t("sessions:room.me"), videoOff: !hasTrackKind(local, "video") });
      if (!cancelled) socket.connect();
    };
    start();

    return () => {
      cancelled = true;
      clearInterval(sampling);
      window.removeEventListener("pagehide", onPageHide);
      // Leaving while recording: what is recorded so far is still sent and
      // the recording closed — best effort, since this page is going away.
      // Anything that does not make it is joined by the server when the
      // session ends, from the parts that arrived.
      const rec = recorderRef.current;
      recorderRef.current = null;
      if (rec) {
        rec.recorder.stop()
          .then(() => { rec.mix.close(); return rec.uploader.drain(15_000); })
          .then(() => sessionsApi.finishRecording(rec.sessionId, rec.recordingId))
          .catch((err) => logger.warn("[VideoRoom] recording left unfinished:", err?.message));
      }
      mesh.closeAll();
      closeSfu();
      relayRef.current?.close();
      relayRef.current = null;
      stopWatchingRef.current?.();
      stopWatchingRef.current = null;
      pagesRef.current = null;
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      // Stopped separately: a screen capture is not part of localStream, and
      // leaving it running keeps the browser's "sharing your screen" banner up
      // after the user has left the room.
      screenTrackRef.current?.stop();
      localStreamRef.current = null;
      cameraTrackRef.current = null;
      screenTrackRef.current = null;
      socketRef.current = null;
      meshRef.current = null;
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [roomToken, lecture, listening]);

  // ── A lecture (PRD LIVE-9) ────────────────────────────────────────────────

  const place = placeOf(stage, mySocketId);

  // With no media server, whoever has the floor is heard only by the lecturer
  // who gave it, whose browser passes the voice on to the others.
  useEffect(() => {
    if (!lecture || !isHost || !meshRef.current || sfuRef.current) return;
    const speaking = voicesToPassOn(stage, mySocketId);
    const voices = streams.filter((s) => s.stream && speaking.includes(s.id)).map(({ id, stream }) => ({ id, stream }));
    if (voices.length === 0 && !relayRef.current) return;
    relayRef.current ??= createVoiceRelay();
    const relay = relayRef.current;
    relay.sync(localStreamRef.current, voices);
    // The same lecturer's other device hears the speakers for itself.
    meshRef.current.sendVoice(voices.length === 0 ? null : (id) => (stage.hosts.includes(id) ? null : relay.trackFor(id)));
  }, [lecture, isHost, stage, streams, mySocketId]);

  const sendVoice = useCallback(
    (track) => (sfuRef.current ? sfuRef.current.setVoice(track) : meshRef.current?.sendVoice()),
    [],
  );
  const onMicrophone = useCallback((open) => {
    setHasMic(open);
    setMicOn(true);
  }, []);
  const turn = useSpeakingTurn({
    place, socketRef, localStreamRef, sendVoice, onMicrophone, onProblem: setMediaError,
  });

  const giveFloor = useCallback((socketId, allowed) => {
    socketRef.current?.emit(SOCKET_EVENTS.GIVE_FLOOR, { socketId, allowed });
  }, []);

  // ── In-room controls ──────────────────────────────────────────────────────
  //
  // The rule itself lives in mediaToggles.js, where it can be tested without a
  // browser or a microphone. What is left here is the React half: keeping the
  // label in step with the tracks.
  //
  // null means there was nothing of that kind to toggle, and it is deliberately
  // not the same as false. Leaving the indicator alone in that case is the
  // point — the previous version returned early and left it reading "live" for a
  // user who had no microphone at all.
  const toggleMic = useCallback(() => {
    const next = toggleTrackKind(localStreamRef.current, "audio");
    if (next === null) return;
    setMicOn(next);
    sfuRef.current?.setMuted("audio", !next).catch(reportMediaFailure("mute"));
  }, []);

  const toggleCamera = useCallback(() => {
    const next = toggleTrackKind(localStreamRef.current, "video");
    if (next === null) return;
    setCameraOn(next);
    sfuRef.current?.setMuted("video", !next).catch(reportMediaFailure("camera"));
  }, []);

  // The local tile shows whatever is being SENT, so it follows the share. Declared
  // before the two callbacks that use it — a const is not hoisted, and reaching
  // it from above is a runtime error rather than a lint nicety.
  const upsertLocalPreview = useCallback((stream, { screen = false } = {}) => {
    setStreams((prev) => prev.map((s) => (s.id === "local"
      ? { ...s, stream, screen, videoOff: !hasTrackKind(stream, "video") } : s)));
  }, []);

  const stopSharing = useCallback(async () => {
    screenTrackRef.current?.stop();
    screenTrackRef.current = null;
    stopWatchingRef.current?.();
    stopWatchingRef.current = null;
    pagesRef.current?.clear();
    // Back to the camera on every peer. If there was never a camera — the user
    // joined with none — this replaces with null, which is a valid sender state
    // meaning "sending nothing".
    setSharing(false);
    upsertLocalPreview(localStreamRef.current ?? new MediaStream());
    await (sfuRef.current ?? meshRef.current)?.replaceVideoTrack(cameraTrackRef.current ?? null);
  }, [upsertLocalPreview]);

  const shareScreen = useCallback(async () => {
    if (sharing) return stopSharing();
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaError(i18n.t("sessions:room.noScreenShare"));
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { max: 15 } } });
      const track = display.getVideoTracks()[0];
      // A page of text: keep it sharp, and let the frames go first.
      track.contentHint = "detail";
      screenTrackRef.current = track;

      // The browser's own "stop sharing" control lives outside this page, so the
      // track ending is the only notice we get that the user used it. Without
      // this the button would still read "stop", and every peer would keep the
      // last frame.
      track.addEventListener("ended", () => { stopSharing(); });

      if (pagesRef.current && !sfuRef.current) {
        // To everyone in a lecture over this one line: as pictures, with the
        // camera at rest meanwhile.
        await meshRef.current?.replaceVideoTrack(null);
        const { audience, show } = pagesRef.current;
        stopWatchingRef.current = watchPage({ track, audience, onChange: show, onProblem: reportMediaFailure("shared page") });
      } else {
        await (sfuRef.current ?? meshRef.current)?.replaceVideoTrack(track, { screen: true });
      }
      upsertLocalPreview(display, { screen: true });
      setSharing(true);
    } catch (err) {
      // Cancelling the picker is a NotAllowedError, and it is not a failure —
      // the user simply changed their mind.
      if (err?.name !== "NotAllowedError") {
        logger.error("[VideoRoom] screen share failed:", err);
        setMediaError(i18n.t("sessions:room.cannotShare"));
      }
    }
  }, [sharing, stopSharing, upsertLocalPreview]);

  const sendMessage = useCallback((text) => {
    const body = String(text ?? "").trim();
    if (!body) return;
    socketRef.current?.emit(SOCKET_EVENTS.CHAT_MESSAGE, { text: body });
  }, []);

  // ── Recording (PRD REC-1) ─────────────────────────────────────────────────

  // The mix follows the room: the host's own microphone, and every peer the
  // server lists as having said yes — nobody else, and nobody before they do.
  // In a lecture, only while they have the floor.
  useEffect(() => {
    const rec = recorderRef.current;
    if (!rec) return;
    const heard = (id) => !lecture || ["host", "speaker"].includes(placeOf(stage, id));
    const peers = streams.filter((s) => s.id !== "local" && recording.consented.includes(s.id) && heard(s.id));
    rec.mix.sync([{ id: "local", stream: localStreamRef.current }, ...peers.map((s) => ({ id: s.id, stream: s.stream }))]);
  }, [streams, recording, lecture, stage]);

  // Closing the tab mid-recording loses whatever has not been sent yet, so the
  // browser is asked to warn first.
  useEffect(() => {
    if (!recorderStatus) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [recorderStatus]);

  const startRecording = useCallback(async () => {
    if (recorderRef.current || recorderStatus || !sessionId) return;
    const mimeType = pickRecordingType();
    if (!mimeType || typeof globalThis.AudioContext !== "function") {
      setRecordNotice({ severity: "error", text: i18n.t("sessions:recording.unsupported") });
      return;
    }
    setRecordNotice(null);
    setRecorderStatus("starting");
    try {
      const row = await sessionsApi.startRecording(sessionId, mimeType);
      const mix = createAudioMix();
      mix.sync([{ id: "local", stream: localStreamRef.current }]);
      const uploader = createPartUploader({
        upload: (n, blob) => sessionsApi.uploadRecordingPart(sessionId, row.id, n, blob),
        onPending: setPendingParts,
        isFinal: isFinalUploadError,
      });
      const recorder = createRecorder({ stream: mix.stream, mimeType, onPart: (blob) => uploader.push(blob) });
      recorderRef.current = { sessionId, recordingId: row.id, mix, uploader, recorder };
      setRecorderStatus("recording");
      socketRef.current?.emit(SOCKET_EVENTS.RECORDING_STARTED, { recordingId: row.id });
    } catch (err) {
      logger.error("[VideoRoom] could not start recording:", err?.message);
      setRecorderStatus(null);
      setRecordNotice({ severity: "error", text: messageForError(err, i18n.t("sessions:recording.cannotStart")) });
    }
  }, [sessionId, recorderStatus]);

  // The room hears at once that it is no longer recorded; then the last part
  // is sent and the recording closed.
  const stopRecording = useCallback(async () => {
    const rec = recorderRef.current;
    if (!rec) return;
    recorderRef.current = null;
    socketRef.current?.emit(SOCKET_EVENTS.RECORDING_STOPPED);
    setRecorderStatus("saving");
    try {
      await rec.recorder.stop();
      rec.mix.close();
      const { left } = await rec.uploader.drain();
      const done = await sessionsApi.finishRecording(rec.sessionId, rec.recordingId);
      // The recording is now a draft lesson (PRD REC-2), being transcribed.
      // A whole sentence for each case — a lesson made or not, parts lost or
      // not — rather than clauses glued together.
      const madeLesson = Boolean(done?.media_id);
      setRecordNotice(left > 0
        ? { severity: "warning", text: i18n.t(madeLesson ? "sessions:recording.savedLessonMissing" : "sessions:recording.savedMissing", { count: left }), mediaId: done?.media_id ?? null }
        : { severity: "success", text: i18n.t(madeLesson ? "sessions:recording.savedLesson" : "sessions:recording.saved"), mediaId: done?.media_id ?? null });
    } catch (err) {
      logger.error("[VideoRoom] could not finish recording:", err?.message);
      setRecordNotice({ severity: "error", text: i18n.t("sessions:recording.finishFailed") });
    } finally {
      setRecorderStatus(null);
      setPendingParts(0);
    }
  }, []);

  // A participant's answer. They may change it at any moment; a "no" takes
  // their audio out of the mix as soon as the room is told.
  const answerRecording = useCallback((consent) => {
    socketRef.current?.emit(SOCKET_EVENTS.RECORDING_CONSENT, { consent: consent === true });
  }, []);

  const dismissRecordNotice = useCallback(() => setRecordNotice(null), []);

  // Only asks; the room closes when the server confirms with "session-ended".
  // Leaving immediately would have navigated a non-host away even though the
  // server refused their request and the session carried on without them.
  // A host still recording saves the recording first, so its last parts are
  // not refused by a session that has already closed it.
  const endSession = useCallback(async () => {
    if (recorderRef.current) await stopRecording();
    logger.debug(`[socket] → ${SOCKET_EVENTS.END_SESSION}`);
    socketRef.current?.emit(SOCKET_EVENTS.END_SESSION, { roomToken });
  }, [roomToken, stopRecording]);

  const leave = useCallback(() => onEndRef.current?.(), []);

  return {
    streams, connected, mediaError, roomError, networkWeak, serverLost, endSession, leave,
    micOn, cameraOn, hasMic, hasCamera, sharing, toggleMic, toggleCamera, shareScreen,
    messages, sendMessage,
    recording, mySocketId, recorderStatus, pendingParts, recordNotice,
    startRecording, stopRecording, answerRecording, dismissRecordNotice,
    listening, stage, people, place, turn, giveFloor,
    user,
  };
};
