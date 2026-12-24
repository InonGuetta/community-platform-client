import { describe, it, expect } from "vitest";
import {
  anchorsFromChunks,
  timeAtWord,
  splitCues,
  buildCues,
  transcriptCues,
  cueIndexAt,
  captionAt,
  toVtt,
  MAX_CUE_WORDS,
} from "./transcriptTiming";

// Captions and the scrolling transcript (PRD MOB-5, MOB-6).

const words = (n, prefix = "מילה") => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`).join(" ");
const list = (text) => text.split(" ");

describe("the timeline", () => {
  it("is interpolated by word between anchors, and held at the ends", () => {
    const anchors = [[0, 10], [10, 20], [20, 60]];
    expect(timeAtWord(anchors, 0)).toBe(10);
    expect(timeAtWord(anchors, 5)).toBe(15);
    expect(timeAtWord(anchors, 15)).toBe(40);
    expect(timeAtWord(anchors, 99)).toBe(60);
    expect(timeAtWord(anchors, -3)).toBe(10);
    expect(timeAtWord([], 4)).toBe(0);
  });

  // A lesson from before migration 041: one start per chunk and the last end.
  it("is estimated from the chunks when no timing was stored", () => {
    const chunks = [
      { content: words(500), start_time: 0, end_time: 200 },
      { content: words(300), start_time: 205, end_time: 330 },
      { content: "", start_time: 330, end_time: 331 },
    ];
    expect(anchorsFromChunks(chunks)).toEqual([[0, 0], [500, 205], [800, 330]]);
    // A book: chunks with no times at all.
    expect(anchorsFromChunks([{ content: "א ב", start_time: null, end_time: null }])).toEqual([]);
  });
});

describe("cutting the text into cues", () => {
  it("follows sentences and paragraphs", () => {
    const cues = splitCues("שלום לכולם. היום נלמד דף.\nפרק חדש");
    expect(cues.map((c) => c.text)).toEqual(["שלום לכולם.", "היום נלמד דף.", "פרק חדש"]);
    expect(cues.map((c) => [c.startWord, c.endWord])).toEqual([[0, 2], [2, 5], [5, 7]]);
  });

  // Whisper's Hebrew often has no punctuation, and a minute-long caption is
  // unreadable.
  it("cuts a long run with no punctuation into even, short pieces", () => {
    const cues = splitCues(words(30));
    expect(cues).toHaveLength(3);
    expect(cues.every((c) => c.text.split(" ").length <= MAX_CUE_WORDS)).toBe(true);
    expect(cues.map((c) => c.text.split(" ").length)).toEqual([10, 10, 10]);
  });
});

describe("cues with times", () => {
  it("place each cue where its words are said", () => {
    const cues = buildCues("א ב. ג ד.", [[0, 0], [2, 10], [4, 20]], list("א ב. ג ד."));
    expect(cues).toEqual([
      { text: "א ב.", start: 0, end: 10 },
      { text: "ג ד.", start: 10, end: 20 },
    ]);
  });

  // "תיקון עברית", or the lecturer's own edit: the times are of the words that
  // were transcribed, and what is shown is not quite them. Ten words here, one a
  // second.
  describe("of a corrected text", () => {
    const said = list("אחת שתיים שלוש ארבע חמש שש שבע שמונה תשע עשר");
    const times = (text) => buildCues(text, [[0, 0], [10, 10]], said).map((c) => [c.start, c.end]);

    // Spread over the timeline in proportion, the second sentence began at 5 —
    // and in a real lesson each dropped passage added to the ones before it.
    it("start where their own words are said, whatever was dropped before them", () => {
      expect(times("אחת שתיים שלוש. שמונה תשע עשר.")).toEqual([[0, 3], [7, 10]]);
    });

    it("start there even when their first word was corrected too", () => {
      expect(times("אחת שתיים שלוש. ושמונה, תשע עשר.")).toEqual([[0, 3], [7, 10]]);
    });

    it("sit between their neighbours when nobody said them", () => {
      expect(times("אחת שתיים שלוש. כותרת. שורה חדשה לגמרי. שמונה תשע עשר.")).toEqual([[0, 3], [3, 4], [4, 7], [7, 10]]);
    });

    it("are spread in proportion when the text is another one altogether", () => {
      expect(times("סיכום השיעור. במשפט אחר.")).toEqual([[0, 5], [5, 10]]);
    });

    it("never go back in time", () => {
      const cues = buildCues("תשע עשר. אחת שתיים שלוש. עוד. חמש שש. שבע שמונה.", [[0, 0], [10, 10]], said);
      const starts = cues.map((c) => c.start);
      expect(starts).toEqual([...starts].sort((a, b) => a - b));
    });
  });

  it("from a transcript: stored timing is precise, chunks are an estimate", () => {
    const chunks = [{ content: "א ב ג ד", start_time: 0, end_time: 8 }];
    expect(transcriptCues({ chunks, timing: [[0, 0], [2, 3], [4, 8]] }).precise).toBe(true);
    const estimated = transcriptCues({ chunks, timing: null });
    expect(estimated.precise).toBe(false);
    expect(estimated.cues[0]).toMatchObject({ text: "א ב ג ד", start: 0, end: 8 });
  });

  it("use the lecturer's edited text when there is one", () => {
    const transcript = { chunks: [{ content: "שגיאה", start_time: 0, end_time: 5 }], edited_text: "תיקון", timing: null };
    expect(transcriptCues(transcript).cues[0].text).toBe("תיקון");
  });

  // The words are counted over all the chunks together, as the server counts
  // them when it stores the timing.
  it("place the edited text by the stored times of the words in the chunks", () => {
    const transcript = {
      chunks: [
        { content: "אחת שתיים שלוש ארבע חמש", start_time: 0, end_time: 5 },
        { content: "שש שבע שמונה תשע עשר", start_time: 5, end_time: 30 },
      ],
      timing: [[0, 0], [5, 5], [7, 20], [10, 30]],
      edited_text: "אחת שתיים שלוש.\nשמונה תשע עשר.",
    };
    expect(transcriptCues(transcript).cues.map((c) => c.start)).toEqual([0, 20]);
  });

  it("are nothing for a book or an unfinished transcript", () => {
    expect(transcriptCues(null)).toBeNull();
    expect(transcriptCues({ chunks: [] })).toBeNull();
    expect(transcriptCues({ chunks: [{ content: "א", start_time: null }] })).toBeNull();
  });
});

describe("following the player", () => {
  const cues = [
    { text: "א", start: 0, end: 4 },
    { text: "ב", start: 5, end: 9 },
    { text: "ג", start: 30, end: 34 },
  ];

  it("finds the cue being said", () => {
    expect(cueIndexAt(cues, 0)).toBe(0);
    expect(cueIndexAt(cues, 6)).toBe(1);
    expect(cueIndexAt(cues, 20)).toBe(1);
    expect(cueIndexAt(cues, 99)).toBe(2);
    expect(cueIndexAt(cues, -1)).toBeNull();
    expect(cueIndexAt([], 3)).toBeNull();
  });

  // Pressing a sentence sends the player to its start, and the player answers
  // with a hair less: the sentence pressed is the one that lights.
  it("is the cue that was jumped to, though the player reports a hair before it", () => {
    expect(cueIndexAt(cues, 4.99999)).toBe(1);
    expect(captionAt(cues, 29.99999)).toBe("ג");
    expect(cueIndexAt(cues, 4.9)).toBe(0);
  });

  it("shows no caption over a long silence", () => {
    expect(captionAt(cues, 6)).toBe("ב");
    expect(captionAt(cues, 10)).toBe("ב");
    expect(captionAt(cues, 20)).toBeNull();
  });
});

describe("the captions file", () => {
  it("is WebVTT, with times and no overlapping cues", () => {
    const vtt = toVtt([
      { text: "שלום", start: 0, end: 2.5 },
      { text: "עולם", start: 2, end: 3725.25 },
    ]);
    expect(vtt).toBe(
      "WEBVTT\n\n1\n00:00:00.000 --> 00:00:02.000\nשלום\n\n2\n00:00:02.000 --> 01:02:05.250\nעולם\n"
    );
  });

  it("says when the times are estimated", () => {
    expect(toVtt([{ text: "א", start: 0, end: 1 }], { precise: false })).toMatch(/^WEBVTT\n\nNOTE\nהזמנים משוערים/);
  });
});
