// Opening the camera and the microphone — whichever of them can be opened.
//
// Both are asked for together, so there is one permission prompt. But a browser
// refuses the whole request when either is missing, busy or blocked, and a
// person with a working microphone and no camera used to enter the room mute.

const AUDIO = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
// "ideal", never "exact": a camera that cannot do it gives what it has.
const VIDEO = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24, max: 30 } };

/** A listener's microphone, for their turn to speak in a lecture (PRD LIVE-9). */
export const openMicrophone = async (devices) => (await devices.getUserMedia({ audio: AUDIO })).getAudioTracks()[0];

/**
 * @param {MediaDevices} devices
 * @returns {Promise<{ stream: MediaStream | null, missing: "video" | "audio" | null, error: any }>}
 *   `error` is the first failure, when neither could be opened.
 */
export const openDevices = async (devices) => {
  let first;
  try {
    return { stream: await devices.getUserMedia({ audio: AUDIO, video: VIDEO }), missing: null, error: null };
  } catch (err) {
    first = err;
  }
  // The voice before the picture, always.
  for (const [constraints, missing] of [[{ audio: AUDIO }, "video"], [{ video: VIDEO }, "audio"]]) {
    try {
      return { stream: await devices.getUserMedia(constraints), missing, error: null };
    } catch {
      // The first failure is the one worth telling.
    }
  }
  return { stream: null, missing: null, error: first };
};
