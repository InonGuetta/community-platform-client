import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import { useTranslation } from "react-i18next";
import { messageForError } from "../../../../utilities/apiError";
import { bookScanPagesLeft } from "../../../../utilities/bookScan";

// "סריקת הספר" (PRD PIPE-14), for whoever may edit the book: reads its pages off
// their pictures, so that highlighting the print copies the right words. At the
// foot of the summary tab, because it is the text the summary is written from —
// and a scan writes the summary again.
//
// `summarizing`: a summary is being written from the text a scan would replace,
// so the button waits for it (the server refuses it meanwhile, ALREADY_QUEUED).
// Spelled out rather than built, so every key stays findable.
const NOTES = { what: "bookScan.what", outdated: "bookScan.outdated", partial: "bookScan.partial", done: "bookScan.done" };

const BookScanPanel = ({ transcript, scanning, summarizing = false, onScan }) => {
  "use no memo"; // messageForError reads i18next outside useTranslation's t while rendering
  const { t } = useTranslation("lesson");
  const pages = transcript?.book_scan_pages ?? 0;
  const done = transcript?.book_scan_done ?? 0;
  const status = transcript?.book_scan_status;
  const failed = status === "error" && !scanning;
  const finished = status === "done" && !scanning;
  // Pages the model would not read keep the PDF's text: going on reads those.
  const left = bookScanPagesLeft(transcript);
  // What the panel says when nothing runs; every state but "done" offers the button.
  let note = "what";
  if (finished) note = transcript?.book_scan_outdated ? "outdated" : left > 0 ? "partial" : "done";

  return (
    <Box data-testid="book-scan" sx={{ display: "flex", flexDirection: "column", gap: 1.5, mt: 4, pt: 3, borderTop: 1, borderColor: "divider" }}>
      <Typography variant="h6" component="h4" sx={{ fontWeight: 800, fontSize: 18 }}>{t("bookScan.title")}</Typography>

      {scanning && (
        <Box role="status" sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <Typography variant="body2" color="text.secondary">
            {pages > 0 ? t("bookScan.progress", { done, pages }) : t("bookScan.starting")}
          </Typography>
          <LinearProgress
            variant={pages > 0 ? "determinate" : "indeterminate"}
            value={pages > 0 ? (100 * done) / pages : undefined}
            aria-label={t("bookScan.title")}
          />
        </Box>
      )}

      {failed && (
        <Alert severity="error">
          {messageForError({ code: transcript?.book_scan_error }, t("bookScan.failed"))}
          {done > 0 && ` ${t("bookScan.kept", { done, pages })}`}
        </Alert>
      )}

      {!scanning && (
        <Typography variant="body2" color="text.secondary">
          {t(NOTES[note], { left, pages })}
        </Typography>
      )}

      {!scanning && note !== "done" && (
        <Button variant="soft" size="small" onClick={onScan} disabled={summarizing} sx={{ alignSelf: "flex-start" }}>
          {(failed && done > 0) || note === "partial" ? t("bookScan.resume") : t("bookScan.start")}
        </Button>
      )}
    </Box>
  );
};

export default BookScanPanel;
