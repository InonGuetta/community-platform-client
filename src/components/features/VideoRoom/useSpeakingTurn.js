import { useCallback, useEffect, useRef, useState } from "react";
import { openMicrophone } from "./mediaCapture";
import { describeMicrophoneError } from "./mediaErrors";
import { SOCKET_EVENTS } from "../../../utilities/socketEvents";
import { logger } from "../../../utilities/logger";

// A listener's turn to speak in a lecture (PRD LIVE-9): their raised hand, and
// their microphone.
//
// The floor is the lecturer's to give, and the microphone is the listener's to
// open: being given the floor opens nothing. A hand may have been up for ten
// minutes, and whatever is being said in that room by then is not for fifty
// people. It closes when the turn ends, whoever ended it.

/**
 * @param {object} args
 * @param {"host" | "speaker" | "waiting" | "listener"} args.place  what the server says they are (lecture.js)
 * @param {{ current: any }} args.socketRef
 * @param {{ current: MediaStream | null }} args.localStreamRef  what this browser sends: empty until they speak
 * @param {(track: MediaStreamTrack | null) => Promise<unknown> | undefined} args.sendVoice
 * @param {(open: boolean) => void} args.onMicrophone
 * @param {(text: string | null) => void} args.onProblem
 */
export const useSpeakingTurn = ({ place, socketRef, localStreamRef, sendVoice, onMicrophone, onProblem }) => {
  // The browser is asking for permission, or the device is opening.
  const [opening, setOpening] = useState(false);
  // They have given the turn back, and the server's word of it is on its way.
  const [done, setDone] = useState(false);
  const trackRef = useRef(null);
  const placeRef = useRef(place);
  useEffect(() => { placeRef.current = place; }, [place]);

  const say = useCallback((raised) => {
    socketRef.current?.emit(SOCKET_EVENTS.RAISE_HAND, { raised });
  }, [socketRef]);

  const closeMicrophone = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    trackRef.current = null;
    track.stop();
    localStreamRef.current?.removeTrack(track);
    onMicrophone(false);
    sendVoice(null)?.catch((err) => logger.warn("[VideoRoom] the voice was not taken down:", err?.message));
  }, [localStreamRef, onMicrophone, sendVoice]);

  // Also "not now", and "I am done speaking": the microphone closes here and
  // now, however long the server takes to hear of it.
  const lowerHand = useCallback(() => {
    setDone(true);
    closeMicrophone();
    say(false);
  }, [closeMicrophone, say]);

  // One device request at a time, with its failure in words.
  const withMicrophone = useCallback(async (act) => {
    onProblem(null);
    setOpening(true);
    try {
      await act(await openMicrophone(navigator.mediaDevices));
      return true;
    } catch (err) {
      logger.warn("[VideoRoom] the microphone did not open:", err?.name ?? err);
      onProblem(describeMicrophoneError(err));
      return false;
    } finally {
      setOpening(false);
    }
  }, [onProblem]);

  // The browser's question is asked now rather than in the middle of the
  // lesson, and the microphone let go at once: nobody is listened to while they wait.
  const raiseHand = useCallback(() => withMicrophone((track) => {
    track.stop();
    say(true);
  }), [withMicrophone, say]);

  const startSpeaking = useCallback(async () => {
    const opened = await withMicrophone(async (track) => {
      // The turn may have ended while the browser was asking…
      if (placeRef.current !== "speaker" || !localStreamRef.current) return track.stop();
      trackRef.current = track;
      localStreamRef.current.addTrack(track);
      track.addEventListener("ended", lowerHand); // unplugged, or taken by the system
      await sendVoice(track);
      // …or while the voice was on its way up.
      if (trackRef.current === track) onMicrophone(true);
    });
    if (!opened) lowerHand();
  }, [withMicrophone, localStreamRef, sendVoice, onMicrophone, lowerHand]);

  useEffect(() => {
    if (place === "speaker") return;
    closeMicrophone();
    setDone(false);
  }, [place, closeMicrophone]);

  return { opening, done, raiseHand, lowerHand, startSpeaking };
};
