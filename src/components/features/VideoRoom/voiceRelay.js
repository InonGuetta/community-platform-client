import { createAudioMix } from "./sessionRecorder";

// Passing a speaker's voice on, in a lecture with no media server (PRD LIVE-9).
//
// A listener is connected to the lecturer alone, and stays so when given the
// floor: a phone could not open a connection to each of fifty people. The
// lecturer's browser lets the others hear them — what it sends each person is
// the lecturer's microphone with every speaker's voice in it, except that
// person's own, which would come back to them as an echo.
//
// The voices have to be playing on this page as well: Chrome gives a remote
// voice to the mix only while some element plays it (SpeakersStrip does).

/** @param {{ AudioContextCtor?: any }} [deps] */
export const createVoiceRelay = ({ AudioContextCtor = globalThis.AudioContext } = {}) => {
  let context = null;
  let speakers = [];
  // Whose voice is left out of it (null: nobody's) → the mix.
  const mixes = new Map();

  const close = () => {
    for (const mix of mixes.values()) mix.close();
    mixes.clear();
    context?.close?.();
    context = null;
    speakers = [];
  };

  return {
    /**
     * @param {MediaStream | null} microphone  the lecturer's
     * @param {{ id: string, stream: MediaStream }[]} voices  everyone with the floor
     */
    sync(microphone, voices) {
      if (voices.length === 0) return close();
      context ??= new AudioContextCtor();
      if (context.state === "suspended") context.resume();
      speakers = voices.map((voice) => voice.id);
      // One speaker alone needs no mix of their own: they hear the microphone.
      const leftOut = [null, ...(speakers.length > 1 ? speakers : [])];
      for (const [id, mix] of mixes) {
        if (leftOut.includes(id)) continue;
        mix.close();
        mixes.delete(id);
      }
      for (const id of leftOut) {
        if (!mixes.has(id)) mixes.set(id, createAudioMix({ context }));
        mixes.get(id).sync([{ id: "microphone", stream: microphone }, ...voices.filter((voice) => voice.id !== id)]);
      }
    },

    /** What this person is sent, or null for the microphone as it is. */
    trackFor(id) {
      const mix = mixes.get(speakers.includes(id) ? id : null);
      return mix?.stream.getAudioTracks()[0] ?? null;
    },

    close,
  };
};
