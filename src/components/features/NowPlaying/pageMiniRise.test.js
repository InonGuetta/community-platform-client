import { test, expect } from "vitest";
import { miniSize, riseFor } from "./pageMiniRise";
import { HEADER_HEIGHT } from "../../layout/shellGeometry";

// The lesson page's small player follows the scroll and nothing else (D-149).
const LINE = HEADER_HEIGHT + 72; // the big player's controls meet the header
const far = 5000;

test("nothing while the big player's line is on the screen", () => {
  expect(riseFor({ playerBottom: 600, scrollLeft: far, height: 252 })).toBe(0);
  expect(riseFor({ playerBottom: LINE, scrollLeft: far, height: 252 })).toBe(0);
});

test("from there a pixel for a pixel, up to its own height and no more", () => {
  for (const scrolled of [1, 40, 251]) {
    expect(riseFor({ playerBottom: LINE - scrolled, scrollLeft: far, height: 252 })).toBe(scrolled);
  }
  expect(riseFor({ playerBottom: LINE - 900, scrollLeft: far, height: 252 })).toBe(252);
});

test("a page that ends early still ends with the whole of it standing", () => {
  // 100px of scroll in all past the line, for a player 252 tall.
  expect(riseFor({ playerBottom: LINE - 50, scrollLeft: 50, height: 252 })).toBeCloseTo(126);
  expect(riseFor({ playerBottom: LINE - 100, scrollLeft: 0, height: 252 })).toBeCloseTo(252);
});

test("a video brings its window up with the bar from md; on a phone it is inside the row", () => {
  expect(miniSize("video", true)).toMatchObject({ row: 72, window: 180 });
  expect(miniSize("audio", true)).toMatchObject({ row: 72, window: 0 });
  expect(miniSize("video", false)).toMatchObject({ row: 64, window: 0 });
});
