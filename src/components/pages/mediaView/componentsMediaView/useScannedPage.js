import { useEffect, useState } from "react";
import { transcriptsApi } from "../../../../api/transcriptsApi";
import { logger } from "../../../../utilities/logger";

/**
 * A scanned page's words, asked for when the page comes near the screen.
 *
 * undefined — not known yet; null — this page has none, and the PDF's own text
 * layer serves. `scan` is scanState(transcript): a change of it asks again, for
 * the pages read since.
 */
export const useScannedPage = ({ mediaId, pageNumber, scan, wanted }) => {
  const key = scan ? `${mediaId}/${pageNumber}/${scan}` : null;
  const [answer, setAnswer] = useState({ key: null, page: null });

  useEffect(() => {
    if (!wanted || !key || answer.key === key) return undefined;
    let cancelled = false;
    transcriptsApi.bookPage(mediaId, pageNumber)
      .then((page) => (page?.lines ? page : null))
      .catch((err) => {
        logger.warn(`[pdf] page ${pageNumber}: no scanned text — ${err.message}`);
        return null;
      })
      .then((page) => { if (!cancelled) setAnswer({ key, page }); });
    return () => { cancelled = true; };
  }, [wanted, key, answer.key, mediaId, pageNumber]);

  if (!key) return null;
  return answer.key === key ? answer.page : undefined;
};
