// The room's media through a media server (LiveKit) — PRD LIVE-7.
//
// The same job peerMesh.js does without one, for any number of people: each
// browser uploads once, in three sizes, and the server sends every participant
// the size that fits the tile it is drawn in and the connection it goes over.
// When a connection is short the server pauses its video and keeps its audio.
//
// LiveKit itself is passed in, like the mesh's connection factory: it is a large
// library that only a room with a media server downloads, and the tests need none.

// Voice first: the browser serves "high" before "low" when the line is short.
const AUDIO_PRESET = { maxBitrate: 32_000, priority: "high" };
const CAMERA_ENCODING = { maxBitrate: 1_500_000, maxFramerate: 24, priority: "low" };
const SCREEN_ENCODING = { maxBitrate: 2_500_000, maxFramerate: 10, priority: "low" };

const PERMISSION_WAIT_MS = 8000;

/**
 * @param {object} args
 * @param {any} args.livekit       the livekit-client module
 * @param {(id: string, peer: object) => void} args.onPeer   someone in the room, as they are now
 * @param {(id: string) => void} args.onPeerLost
 * @param {(weak: boolean) => void} args.onWeak   our own connection
 * @param {() => void} args.onLost   the media server is gone and a new admission is needed
 * @param {(message: string) => void} [args.log]
 */
export const createSfuRoom = ({ livekit, onPeer, onPeerLost, onWeak, onLost, log = () => {} }) => {
  const { Room, RoomEvent, Track, ConnectionQuality, DisconnectReason } = livekit;
  const { Source } = Track;
  const room = new Room({
    adaptiveStream: true, // receive the size the tile is drawn in; nothing for one out of sight
    dynacast: true, // stop uploading a size nobody receives
    stopLocalTrackOnUnpublish: false, // the tracks are the caller's
    publishDefaults: {
      simulcast: true, dtx: true, red: true,
      audioPreset: AUDIO_PRESET, videoEncoding: CAMERA_ENCODING, screenShareEncoding: SCREEN_ENCODING,
    },
  });

  let closed = false;
  let screenTrack = null;
  let voiceTrack = null;
  // identity → { track, stream }: the voice as a stream of its own, for the
  // recorder. Rebuilt only when the track changes — a new stream there means a
  // new source in the mix.
  const voices = new Map();

  const voiceOf = (identity, audioTrack) => {
    const track = audioTrack?.mediaStreamTrack ?? null;
    const known = voices.get(identity);
    if (known && known.track === track) return known.stream;
    const stream = track ? new MediaStream([track]) : null;
    voices.set(identity, { track, stream });
    return stream;
  };

  const report = (participant) => {
    if (closed || participant === room.localParticipant) return;
    const audio = participant.getTrackPublication(Source.Microphone)?.track ?? null;
    const screen = participant.getTrackPublication(Source.ScreenShare);
    const camera = participant.getTrackPublication(Source.Camera);
    const shown = screen?.track ? screen : camera;
    // adaptiveStream stops only what a tile has drawn: a camera that was never
    // drawn, because a page is shown in its place, would go on arriving whole.
    if (camera && camera.isDesired === Boolean(screen?.track)) camera.setSubscribed(!screen?.track);
    const video = shown?.track && !shown.isMuted ? shown.track : null;
    onPeer(participant.identity, {
      label: participant.name || null,
      connected: true,
      stream: voiceOf(participant.identity, audio),
      audioTrack: audio,
      videoTrack: video,
      screen: Boolean(video) && shown === screen,
      videoOff: !video,
      videoPaused: video?.streamState === Track.StreamState.Paused,
    });
  };

  room
    .on(RoomEvent.ParticipantConnected, report)
    .on(RoomEvent.ParticipantDisconnected, (participant) => {
      voices.delete(participant.identity);
      if (!closed) onPeerLost(participant.identity);
    })
    .on(RoomEvent.TrackSubscribed, (_track, _publication, participant) => report(participant))
    // Not TrackUnsubscribed: that one comes while the track is still in its place.
    .on(RoomEvent.TrackUnpublished, (_publication, participant) => report(participant))
    .on(RoomEvent.TrackMuted, (_publication, participant) => report(participant))
    .on(RoomEvent.TrackUnmuted, (_publication, participant) => report(participant))
    .on(RoomEvent.TrackStreamStateChanged, (_publication, _state, participant) => report(participant))
    .on(RoomEvent.ConnectionQualityChanged, (quality, participant) => {
      if (closed || participant !== room.localParticipant) return;
      onWeak(quality === ConnectionQuality.Poor || quality === ConnectionQuality.Lost);
    })
    .on(RoomEvent.Reconnecting, () => { log("reconnecting"); if (!closed) onWeak(true); })
    .on(RoomEvent.Reconnected, () => { log("reconnected"); if (!closed) onWeak(false); })
    .on(RoomEvent.Disconnected, (reason) => {
      log(`disconnected (${DisconnectReason?.[reason] ?? reason})`);
      if (closed) return;
      closed = true;
      // Put out by our own server: the session ended, or the socket was gone
      // too long. The socket brings the news in both cases, so asking to come
      // back here would only fight it.
      const removed = [DisconnectReason.ROOM_DELETED, DisconnectReason.PARTICIPANT_REMOVED, DisconnectReason.DUPLICATE_IDENTITY];
      if (!removed.includes(reason)) onLost();
    });

  const publish = async (track, source) => {
    const publication = await room.localParticipant.publishTrack(track, { source });
    // Muted before it was published: say so, rather than send silence.
    if (!track.enabled) await publication.mute();
  };

  const publishScreen = (track) => publish(track, Source.ScreenShare);

  // Our server lets a listener speak before it tells the room so; this is for
  // the news of it arriving here by the other road, the media server's.
  const allowedToSpeak = () => new Promise((resolve) => {
    if (room.localParticipant.permissions?.canPublish) return resolve(true);
    const answer = (allowed) => {
      clearTimeout(giveUp);
      room.off(RoomEvent.ParticipantPermissionsChanged, onChange);
      resolve(allowed);
    };
    const onChange = () => { if (room.localParticipant.permissions?.canPublish) answer(true); };
    const giveUp = setTimeout(() => answer(false), PERMISSION_WAIT_MS);
    room.on(RoomEvent.ParticipantPermissionsChanged, onChange);
  });

  return {
    /** Connect, then send what there is — the voice first. */
    connect: async ({ url, token, stream, screen = null }) => {
      await room.connect(url, token);
      if (closed) return;
      log(`connected with ${room.remoteParticipants.size} other(s)`);
      for (const participant of room.remoteParticipants.values()) report(participant);
      for (const track of stream?.getAudioTracks() ?? []) {
        voiceTrack = track;
        await publish(track, Source.Microphone);
      }
      if (screen) {
        screenTrack = screen;
        await publishScreen(screen);
      }
      for (const track of stream?.getVideoTracks() ?? []) await publish(track, Source.Camera);
    },

    /** The mute buttons: the server tells the others, and nothing is uploaded meanwhile. */
    setMuted: async (kind, muted) => {
      const publication = room.localParticipant.getTrackPublication(kind === "audio" ? Source.Microphone : Source.Camera);
      await (muted ? publication?.mute() : publication?.unmute());
    },

    /** The microphone of a listener given the floor; null when their turn is over. */
    setVoice: async (track) => {
      const old = voiceTrack;
      voiceTrack = track;
      if (old) await room.localParticipant.unpublishTrack(old);
      if (!track) return;
      const allowed = await allowedToSpeak();
      if (voiceTrack !== track) return; // their turn ended meanwhile
      if (!allowed) throw new Error("not allowed to publish");
      await publish(track, Source.Microphone);
    },

    /** Same call as the mesh's. The camera stays published beside the screen. */
    replaceVideoTrack: async (track, { screen = false } = {}) => {
      if (screenTrack) {
        const old = screenTrack;
        screenTrack = null;
        await room.localParticipant.unpublishTrack(old);
      }
      if (screen && track) {
        screenTrack = track;
        await publishScreen(track);
      }
    },

    isOpen: () => !closed,

    close: () => {
      closed = true;
      voices.clear();
      return room.disconnect(false);
    },
  };
};
