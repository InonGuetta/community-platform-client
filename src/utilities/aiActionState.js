// The on-demand AI actions on a transcript — "תיקון עברית", "כותרות משנה" and
// "סריקת הספר" — run on the server's queue (PRD PIPE-5, PIPE-14) and report back
// through the transcript row: `hebrew_fix_status`, `headings_status` and
// `book_scan_status`, each queued → running → done | error (server migrations
// 039 and 057).
//
// These are the rules the page reads them by, in one place.

const BUSY = new Set(["queued", "running"]);

// Still to come back: the page keeps polling, and the button stays pressed.
export const isAiActionBusy = (status) => BUSY.has(status);

// What changed between two looks at one action's status, if it is something
// to announce: it finished, or it failed. A row first seen already 'done' (a
// reload long after the run) is not an event, and neither is anything else.
export const aiActionOutcome = (previous, next) => {
  if (!isAiActionBusy(previous)) return null;
  if (next === "done") return "done";
  if (next === "error") return "error";
  return null;
};

// The actions, as the transcript row names their columns.
export const AI_ACTION_FIELDS = Object.freeze({
  hebrewFix: { status: "hebrew_fix_status", error: "hebrew_fix_error" },
  headings: { status: "headings_status", error: "headings_error" },
  bookScan: { status: "book_scan_status", error: "book_scan_error" },
});

// A finished book scan that left pages the model would not read: those kept the
// PDF's own text, and the server counts them out of `book_scan_done` (and lets
// the scan be pressed again, which reads only them).
export const bookScanPagesLeft = (transcript) =>
  transcript?.book_scan_status === "done"
    ? Math.max(0, (transcript.book_scan_pages ?? 0) - (transcript.book_scan_done ?? 0))
    : 0;
