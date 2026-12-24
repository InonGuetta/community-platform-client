import { describe, it, expect } from "vitest";
import { alignWords } from "./wordAlignment";

// A corrected text against the words its times belong to (transcriptTiming).

const words = (text) => text.split(" ");

// The timed word found for each shown one, "-" where there is none.
const found = (shown, timed) => {
  const said = words(timed);
  return alignWords(words(shown), said).map((at) => (at === undefined ? "-" : said[at])).join(" ");
};

describe("which word is which", () => {
  it("is each word itself when nothing was corrected, repeated words included", () => {
    expect(alignWords(words("כן כן כן אמרנו כן"), words("כן כן כן אמרנו כן"))).toEqual([0, 1, 2, 3, 4]);
    expect(alignWords([], [])).toEqual([]);
  });

  it("does not mind the points, quotes and commas a correction adds", () => {
    expect(found("״ושלח בְּיַד, אִישׁ עתי״.", "ושלח ביד איש עתי")).toBe("ושלח ביד איש עתי");
    expect(found("The Lesson, today:", "the lesson today")).toBe("the lesson today");
  });

  // What this is for: counting from the start, everything after the dropped
  // words would be three words early.
  it("finds what follows a dropped passage", () => {
    expect(alignWords(words("אחת שתיים שלוש שבע שמונה תשע"), words("אחת שתיים שלוש ארבע חמש שש שבע שמונה תשע"))).toEqual([0, 1, 2, 6, 7, 8]);
  });

  it("finds what follows an added one, and leaves the added words out", () => {
    expect(found("אחת שתיים כותרת חדשה לגמרי שלוש ארבע", "אחת שתיים שלוש ארבע")).toBe("אחת שתיים - - - שלוש ארבע");
  });

  // Said twice, a phrase does not say which of the two this is; the words
  // around it do.
  it("is not misled by a phrase that is said more than once", () => {
    const timed = "כמו שאמרנו פתח דבר כמו שאמרנו סוף דבר";
    expect(alignWords(words("פתח דבר כמו שאמרנו סוף דבר"), words(timed))).toEqual([2, 3, 4, 5, 6, 7]);
  });

  // One order in both texts: a phrase moved to the front would otherwise send
  // the lesson's times to the end and back.
  it("leaves out a phrase that was moved", () => {
    const places = alignWords(words("שמונה תשע אחת שתיים שלוש ארבע"), words("אחת שתיים שלוש ארבע חמש שש שבע שמונה תשע"));
    expect(places).toEqual([undefined, undefined, 0, 1, 2, 3]);
  });

  it("finds nothing in a text that shares no words with it", () => {
    expect(alignWords(words("סיכום קצר של השיעור"), words("אחת שתיים שלוש"))).toEqual([undefined, undefined, undefined, undefined]);
  });
});
