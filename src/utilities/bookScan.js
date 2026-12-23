// How far the scan of a book is, as its transcript row tells it (server
// migration 057) — every rule the page reads those columns by, in one place.

/** "done", "partial" — some pages are read — or null: nothing to ask for. */
export const scanState = (transcript) => {
  if (transcript?.book_scan_status === "done") return "done";
  return transcript?.book_scan_done > 0 ? "partial" : null;
};

// A finished book scan that left pages the model would not read: those kept the
// PDF's own text, and the server counts them out of `book_scan_done` (and lets
// the scan be pressed again, which reads only them).
export const bookScanPagesLeft = (transcript) =>
  transcript?.book_scan_status === "done"
    ? Math.max(0, (transcript.book_scan_pages ?? 0) - (transcript.book_scan_done ?? 0))
    : 0;

// Is there anything left for a scan to read — never finished, or finished with
// pages left? A finished scan by an older model is a separate question
// (`book_scan_outdated`), which the scan panel asks and the quality notice does not.
export const scanIncomplete = (transcript) =>
  transcript?.book_scan_status !== "done" || bookScanPagesLeft(transcript) > 0;
