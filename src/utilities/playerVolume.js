import { useSyncExternalStore } from "react";

// How loud lessons play: one setting for every player, not one per player. The
// lesson page and the bottom player are two players with one lesson passing
// between them, and while each kept a volume of its own, starting at full, a
// lesson turned down on its page came back at full the moment the reader left
// it. Remembered across reloads too, like the captions choice.
//
// `volume` and `muted` are apart on purpose. Muting does not touch `volume`, so
// unmuting restores exactly the level that was set before — which is what
// "click again and the sound comes back as it was" means. A user who instead
// drags the slider to zero has genuinely chosen silence, so the speaker button
// lifts them back to the last audible level (`audible`) rather than to 0.

const KEY = "playerVolume";
const FULL = { volume: 1, muted: false, audible: 1 };

const level = (value, fallback) => (Number.isFinite(value) && value >= 0 && value <= 1 ? value : fallback);

// In a try, because localStorage can throw, and can hold anything.
const read = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!saved) return FULL;
    return { volume: level(saved.volume, 1), muted: saved.muted === true, audible: level(saved.audible, 1) || 1 };
  } catch {
    return FULL;
  }
};

let current = read();
const listeners = new Set();

const set = (change) => {
  current = { ...current, ...change };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* not remembered */ }
  listeners.forEach((listener) => listener());
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Dragging the slider up is itself a request to hear something.
export const changeVolume = (next) => set(next > 0 ? { volume: next, audible: next, muted: false } : { volume: next });

export const toggleMute = () => {
  if (current.volume === 0) set({ volume: current.audible, muted: false });
  else set({ muted: !current.muted });
};

/** @returns {{ volume: number, muted: boolean }} */
export const usePlayerVolume = () => useSyncExternalStore(subscribe, () => current);
