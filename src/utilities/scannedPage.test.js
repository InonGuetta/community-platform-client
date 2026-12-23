import { describe, expect, test } from "vitest";
import { scannedTextContent } from "./scannedPage";
import { bookScanPagesLeft, scanIncomplete, scanState } from "./bookScan";

// A page 600×800 points, shown at twice its size; the server measured it in a
// picture 1200 wide, so one of its pixels is half a point.
const viewport = {
  width: 1200, height: 1600, scale: 2, rotation: 0,
  convertToPdfPoint: (x, y) => [x / 2, 800 - y / 2],
};
const page = (...lines) => ({ width: 1200, height: 1600, lines });

describe("a scanned page as pdf.js's text layer takes it", () => {
  test("each word over its ink, reaching back to the word before it; a line ends where it ends", () => {
    const { items, styles } = scannedTextContent(
      page({ y: 100, h: 20, words: [["בראשית", 900, 80], ["ברא", 820, 60]] }, { y: 140, h: 20, words: [["12", 700, 30]] }), viewport
    );
    expect(items.map((i) => [i.str, i.hasEOL])).toEqual([["בראשית ", false], ["ברא", true], ["12", true]]);
    // 80 px of ink and the 20 px to the next word, in points.
    expect(items[0].width).toBe(50);
    expect(items[0].transform[4]).toBe(440);
    expect([items[1].width, items[1].transform[4]]).toEqual([30, 410]);
    expect(items.every((i) => i.dir === "rtl" && styles[i.fontName])).toBe(true);
    // The baseline is at the foot of the letters, not above them or a line below.
    const foot = 2 * (800 - items[0].transform[5]);
    expect(foot).toBeGreaterThan(114);
    expect(foot).toBeLessThan(126);
  });

  test("a wide gap inside a line is not highlighted", () => {
    const { items } = scannedTextContent(page({ y: 100, h: 20, words: [["א", 900, 20], ["ב", 300, 20]] }), viewport);
    expect(items[0].width).toBe(10);
  });

  test("a page with nothing on it has no words", () => {
    expect(scannedTextContent(page(), viewport).items).toEqual([]);
  });
});

test("how far a scan is: done, some pages, or nothing to ask for", () => {
  expect(scanState({ book_scan_status: "done", book_scan_done: 5 })).toBe("done");
  expect(scanState({ book_scan_status: "running", book_scan_done: 2 })).toBe("partial");
  expect(scanState({ book_scan_status: "error", book_scan_done: 2 })).toBe("partial");
  for (const none of [null, undefined, {}, { book_scan_status: "queued", book_scan_done: 0 }]) expect(scanState(none)).toBeNull();
});

test("a book scan's pages left: only once it is done, never below zero", () => {
  expect(bookScanPagesLeft({ book_scan_status: "done", book_scan_pages: 547, book_scan_done: 527 })).toBe(20);
  expect(bookScanPagesLeft({ book_scan_status: "done", book_scan_pages: 547, book_scan_done: 547 })).toBe(0);
  expect(bookScanPagesLeft({ book_scan_status: "running", book_scan_pages: 547, book_scan_done: 120 })).toBe(0);
  expect(bookScanPagesLeft({ book_scan_status: "done" })).toBe(0);
  expect(bookScanPagesLeft(undefined)).toBe(0);
});

test("a scan is incomplete until it is done with every page read", () => {
  expect(scanIncomplete(undefined)).toBe(true);
  expect(scanIncomplete({ book_scan_status: "error", book_scan_done: 3 })).toBe(true);
  expect(scanIncomplete({ book_scan_status: "done", book_scan_pages: 547, book_scan_done: 527 })).toBe(true);
  expect(scanIncomplete({ book_scan_status: "done", book_scan_pages: 547, book_scan_done: 547 })).toBe(false);
});
