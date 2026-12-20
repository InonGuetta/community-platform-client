// How far the scan of a book is, as its transcript row tells it (server
// migration 057).

/** "done", "partial" — some pages are read — or null: nothing to ask for. */
export const scanState = (transcript) => {
  if (transcript?.book_scan_status === "done") return "done";
  return transcript?.book_scan_done > 0 ? "partial" : null;
};
