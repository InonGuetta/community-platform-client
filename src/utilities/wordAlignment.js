// Which word of one text is which word of another version of it.
//
// A recording's times belong to the words it was transcribed into, and what the
// reader sees may be a corrected version of them: "תיקון עברית", or the
// lecturer's own edit. A correction is never even — a stammer dropped here, a
// passage there, one word split into two — so counting words from the start is
// wrong by everything that was dropped or added on the way.
//
// So the words themselves say where they are. Two neighbouring words that occur
// exactly once in each text are the same place in both; a corrected text is full
// of such pairs, and the rare word between two of them is a word or two away. It
// takes one pass over each text — a tenth of a second for a three-hour lesson,
// where comparing 22,000 words with 22,000 would freeze the page.

// The letters and digits alone: a correction adds points, quotes and commas.
const keyOf = (word) => word.normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

// Each pair of neighbouring words, and where it is — null when it is in more
// than one place.
const pairsOf = (words) => {
  const keys = words.map(keyOf);
  const places = new Map();
  for (let i = 1; i < keys.length; i += 1) {
    const pair = `${keys[i - 1]} ${keys[i]}`;
    places.set(pair, places.has(pair) ? null : i - 1);
  }
  return places;
};

// The most places that come in one order in both texts (a longest increasing
// subsequence). A phrase that was moved, or is the same by chance, is left out:
// followed, it would send the lesson's times back and forth.
const inOneOrder = (places) => {
  const lastOf = []; // lastOf[n]: the earliest place a run of n + 1 can end at
  const before = [];
  places.forEach(([, timed], k) => {
    let low = 0;
    let high = lastOf.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (places[lastOf[mid]][1] < timed) low = mid + 1;
      else high = mid;
    }
    before[k] = low > 0 ? lastOf[low - 1] : null;
    lastOf[low] = k;
  });

  const kept = [];
  for (let k = lastOf.length ? lastOf[lastOf.length - 1] : null; k !== null; k = before[k]) kept.push(places[k]);
  return kept.reverse();
};

/**
 * For each word of `shown`, the index of the same word in `timed` — ascending —
 * or undefined where the two texts say different things.
 *
 * @param {string[]} shown
 * @param {string[]} timed
 * @returns {(number|undefined)[]}
 */
export const alignWords = (shown, timed) => {
  // Most lessons: nobody edited anything.
  if (shown.length === timed.length && shown.every((word, i) => word === timed[i])) return shown.map((_, i) => i);

  const timedPairs = pairsOf(timed);
  const common = [];
  for (const [pair, at] of pairsOf(shown)) {
    const same = timedPairs.get(pair);
    if (at !== null && same !== null && same !== undefined) common.push([at, same]);
  }

  const match = new Array(shown.length).fill(undefined);
  for (const [at, same] of inOneOrder(common)) {
    match[at] = same;
    match[at + 1] = same + 1;
  }
  return match;
};
