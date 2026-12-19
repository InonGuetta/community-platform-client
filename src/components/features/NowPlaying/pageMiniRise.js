import { HEADER_HEIGHT, NOW_PLAYING_HEIGHT, NOW_PLAYING_VIDEO, bottomChromeFor } from "../../layout/shellGeometry";

// How far the lesson page's small player stands out of the foot of the screen
// (D-149) — plain numbers, so the rule can be read and tested without a page.
//
// It is tied to the scroll and to nothing else: no timer and no fade. Once the
// big player's line — the strip of controls along its bottom edge — starts to
// go under the header, every pixel scrolled brings the small one up a pixel,
// and every pixel back takes it down one. So it moves at the speed of the hand,
// and stops where the hand stops.

// The strip of controls at the foot of the big player.
const LINE_HEIGHT = 72;

/** What has to come up: the bar's row, and the video window standing on it. */
export const miniSize = (type, wide) => {
  const at = wide ? "md" : "xs";
  return {
    row: NOW_PLAYING_HEIGHT[at],
    // Below md the picture is inside the row (D-147).
    window: wide && type === "video" ? NOW_PLAYING_VIDEO.md.height : 0,
    // The room the page's foot needs for it, beyond the dock's.
    room: bottomChromeFor(type).clearance[at] - bottomChromeFor(null).clearance[at],
  };
};

/**
 * @param {object} at
 * @param {number} at.playerBottom  the big player's bottom edge, from the top of the screen
 * @param {number} at.scrollLeft    how much further down the page can scroll
 * @param {number} at.height        the small player's whole height (row + window)
 * @returns {number} px of it above the screen's edge, 0 to `height`
 */
export const riseFor = ({ playerBottom, scrollLeft, height }) => {
  const past = HEADER_HEIGHT + LINE_HEIGHT - playerBottom;
  if (past <= 0) return 0;
  // A short page may end before there has been a pixel of scroll for every
  // pixel of the player. Then it comes up faster, so that at the end of the
  // page it stands whole rather than stuck halfway.
  const runway = past + Math.max(0, scrollLeft);
  const pace = Math.max(1, height / runway);
  return Math.min(height, past * pace);
};
