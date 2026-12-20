// A scanned book's page (server migration 057): its words and where each one is
// printed, as pdf.js's text layer wants them — so that highlighting the print
// selects the right words instead of the PDF's own broken OCR.
//
// The server measures in the pixels of a picture of the page; pdf.js in the
// page's own units, from its bottom corner. The viewport knows both.

// The size of type, for letters of height 1: a Hebrew letter is about three
// quarters of its font's size. The rest of the span's box falls above and below
// the letters, which is what a highlighted line looks like.
const FONT_SIZE = 1.3;
// How far down its font a line of letters stands.
const ASCENT = 0.9;
// Words farther apart than this many letter-heights are not joined by the
// highlight: two ends of a heading, not two words of a sentence.
const MAX_SPACE = 4;
const FONT = "scan";

/**
 * @param {{ width: number, height: number, lines: { y: number, h: number, words: [string, number, number][] }[] }} page
 * @param {object} viewport  pdf.js's, unrotated, at any scale
 * @returns {object} what TextLayer takes as its textContentSource
 */
export const scannedTextContent = (page, viewport) => {
  const toView = viewport.width / page.width;
  const toPage = toView / viewport.scale;
  const items = page.lines.flatMap((line) =>
    line.words.map(([text, x, w], i) => {
      const next = line.words[i + 1];
      // Each word reaches to the one after it, so a selection has no holes and
      // the space between them is copied.
      const gap = next ? x - (next[1] + next[2]) : 0;
      const reach = gap > 0 && gap < MAX_SPACE * line.h ? gap : 0;
      const size = FONT_SIZE * line.h;
      const top = line.y - (size - line.h) / 2;
      const [left, baseline] = viewport.convertToPdfPoint((x - reach) * toView, (top + ASCENT * size) * toView);
      return {
        str: next ? `${text} ` : text,
        // Every word, a number too: the line runs right to left, and this is
        // what puts the space on the side of the next word.
        dir: "rtl",
        width: (w + reach) * toPage,
        height: size * toPage,
        transform: [size * toPage, 0, 0, size * toPage, left, baseline],
        fontName: FONT,
        hasEOL: !next,
      };
    }));
  return { items, styles: { [FONT]: { fontFamily: "sans-serif", ascent: ASCENT, descent: ASCENT - 1, vertical: false } }, lang: "he" };
};
