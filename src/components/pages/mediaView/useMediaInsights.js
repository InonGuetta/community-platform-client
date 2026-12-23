import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchTranscript } from "../../../store/slicesAndThunks/transcriptSlice/transcriptGet";
import {
  generateKeyPointHeadings,
  scanBook,
  triggerTranscriptPipeline,
} from "../../../store/slicesAndThunks/transcriptSlice/transcriptPut";
import { selectTranscriptByMediaId } from "../../../store/selectors/transcriptSelectors";
import { selectUser } from "../../../store/selectors/authSelectors";
import { canManageMedia } from "../../../utilities/permissions";
import { mediaTypes } from "../../../utilities/constant";
import { nextPollDelay, hasExceededPollWindow } from "../../../utilities/pollingSchedule";
import { isAiActionBusy, aiActionOutcome, AI_ACTION_FIELDS } from "../../../utilities/aiActionState";
import { scanState } from "../../../utilities/bookScan";
import { notify } from "../../../store/slicesAndThunks/snackbarSlice";
import { messageForError } from "../../../utilities/apiError";
import i18n from "../../../i18n/i18n";

// Everything behind the summary / chapters / transcript panels: fetching the
// transcript, watching it while the workers run, the two on-demand AI actions,
// and who is allowed to trigger them.
//
// Lives apart from useMediaViewPageController because the media page is no
// longer the only place these panels appear — the notebook floats the same
// block under its source preview. The polling loop below is the reason this is
// a shared hook and not a copy: it carries a backoff, a ceiling and a
// visibility listener, none of which survive being duplicated by hand.
//
// Takes the media OBJECT as well as the id: the page reads it from the shared
// mediaSlice and the notebook dialog fetches its own, and the id alone cannot
// answer "is this a document" or "may this viewer edit it".

// 'analyzing' is included so polling continues through the AI step. Without it
// the page stopped watching the moment transcription finished, and the summary
// — written afterwards by the LLM worker — never appeared without a reload.
const IN_FLIGHT_STATUSES = new Set(["pending", "processing", "analyzing"]);

// The actions whose end is said out loud: their name in AI_ACTION_FIELDS, and the
// toast for each outcome.
const ANNOUNCED = [
  ["hebrewFix", "lesson:aiActions.hebrewFixed", "lesson:aiActions.hebrewFixFailed"],
  ["headings", "lesson:aiActions.headingsMade", "lesson:aiActions.headingsFailed"],
  ["bookScan", "lesson:aiActions.bookScanned", "lesson:aiActions.bookScanFailed"],
];

// One on-demand action this page starts: whether it is running, and the press.
// "Running" is the ROW's word, not this page's — the work is on the server's
// queue, so it is still running after a reload, in another tab, or for a
// second person looking at the same lesson. `requesting` covers only the moment
// between the press and the server's 202.
const useQueuedAiAction = (thunk, mediaId, status) => {
  const dispatch = useDispatch();
  const [requesting, setRequesting] = useState(false);
  const start = useCallback(async () => {
    if (!mediaId) return;
    setRequesting(true);
    await dispatch(thunk(mediaId));
    setRequesting(false);
  }, [dispatch, thunk, mediaId]);
  return [requesting || isAiActionBusy(status), start];
};

const useMediaInsights = (mediaId, media) => {
  const dispatch = useDispatch();

  // This is a selector FACTORY: calling it inline built a fresh createSelector
  // on every render, so its memoisation never applied. Memoising per id keeps
  // one instance alive, which then returns a stable reference while the
  // underlying value is unchanged.
  const selectTranscript = useMemo(() => selectTranscriptByMediaId(mediaId), [mediaId]);
  const transcript = useSelector(selectTranscript);

  // A book is loaded WITHOUT its chunks' text. A sefer's text is megabytes, and
  // reading it on every visit ran past the server's query timeout as a 503 —
  // so the summary and the discussion tab of the book never loaded. Nothing on
  // this page reads a book's chunk text: what it needs is that the chunks
  // exist, and their pages. The download menu fetches the text on its click.
  const bookPage = media?.media_type === mediaTypes.text;
  const transcriptRequest = useCallback(
    (id) => (bookPage ? { mediaId: id, content: false } : id),
    [bookPage]
  );

  // Text media is included now that books get summarised too. A document with
  // no summary yet simply has no transcripts row, so this 404s and the thunk
  // rejects — which is the correct "nothing here yet" and is already handled.
  //
  // The id check is what makes this safe on the media page, where `media` comes
  // from the shared slice and can still be the previously viewed item for a
  // render or two after the route changes.
  useEffect(() => {
    if (media?.id && String(media.id) === String(mediaId)) {
      dispatch(fetchTranscript(transcriptRequest(mediaId))).catch(() => {});
    }
  }, [dispatch, mediaId, media?.id, transcriptRequest]);

  // True once polling has given up — see pollingSchedule.js for why that can
  // happen while the row still says 'processing'.
  const [pollingStalled, setPollingStalled] = useState(false);
  // Bumping this restarts the poll after the user asks to check again.
  const [pollAttemptEpoch, setPollAttemptEpoch] = useState(0);

  const retryPolling = useCallback(() => setPollAttemptEpoch((n) => n + 1), []);

  useEffect(() => {
    setPollingStalled(false);
  }, [mediaId]);

  // While the workers are running, the transcript row sits in 'pending' or
  // 'processing'. Poll until it reaches 'done' / 'error', with the gap growing
  // so a long job is not hammered, and a hard ceiling so a wedged worker cannot
  // keep this running forever.
  //
  // A self-scheduling timeout rather than setInterval: the delay changes between
  // ticks, and this way a slow response can never overlap the next request.
  // Also while any AI action is queued or running (PRD PIPE-5): they are
  // done by the LLM worker now, and the row is how the page learns the result.
  const hebrewFixStatus = transcript?.[AI_ACTION_FIELDS.hebrewFix.status];
  const headingsStatus = transcript?.[AI_ACTION_FIELDS.headings.status];
  const bookScanStatus = transcript?.[AI_ACTION_FIELDS.bookScan.status];
  const aiBusy = [hebrewFixStatus, headingsStatus, bookScanStatus].some(isAiActionBusy);
  // The status alone, not the row: see the dependencies below. (No row means no
  // status, which is not in flight — the same early return as before.)
  const transcriptStatus = transcript?.status;

  useEffect(() => {
    if (!mediaId || !(IN_FLIGHT_STATUSES.has(transcriptStatus) || aiBusy)) return;

    let timer = null;
    let attempt = 0;
    let cancelled = false;
    const startedAt = Date.now();

    const schedule = () => {
      if (cancelled) return;
      if (hasExceededPollWindow(startedAt)) {
        setPollingStalled(true);
        return;
      }
      // Nothing is watching a hidden tab, and browsers throttle these anyway.
      // Leaving `timer` null lets the visibility listener pick it back up.
      if (document.hidden) return;
      const delay = nextPollDelay(attempt);
      attempt += 1;
      timer = setTimeout(tick, delay);
    };

    const tick = async () => {
      timer = null;
      if (cancelled) return;
      await dispatch(fetchTranscript(transcriptRequest(mediaId)));
      schedule();
    };

    // Coming back to the tab should show the current state immediately rather
    // than after another backed-off wait.
    const handleVisibilityChange = () => {
      if (cancelled || document.hidden || timer !== null) return;
      tick();
    };

    schedule();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
    // Depends on the status, deliberately NOT on transcript. Every poll
    // returns a new object, so depending on the whole thing would tear this
    // effect down and rebuild it on every response — resetting the backoff and
    // the ceiling clock each time, and defeating the point of both. Only a
    // change of status should restart it.
  }, [dispatch, mediaId, transcriptStatus, aiBusy, pollAttemptEpoch, transcriptRequest]);

  // An action finishing or failing is said out loud: it ran on the server for
  // minutes, and the reader may be looking at another tab of the page. Only a
  // CHANGE from busy is announced — a row first seen already finished (a visit
  // long after the run) is not news.
  const aiStatuses = { hebrewFix: hebrewFixStatus, headings: headingsStatus, bookScan: bookScanStatus };
  const previousAi = useRef({ mediaId, ...aiStatuses });
  // The transcript is read for the error code only, at the moment a status
  // changes — an effect event, so the row is not a dependency: depending on it
  // would re-run the effect below on every poll.
  const announce = useEffectEvent((before) => {
    for (const [action, doneKey, failedKey] of ANNOUNCED) {
      const outcome = aiActionOutcome(before[action], aiStatuses[action]);
      if (outcome === "done") dispatch(notify({ message: i18n.t(doneKey), severity: "success" }));
      if (outcome === "error") {
        const code = transcript?.[AI_ACTION_FIELDS[action].error];
        dispatch(notify({ message: messageForError({ code }, i18n.t(failedKey)), severity: "error" }));
      }
    }
  });
  useEffect(() => {
    const before = previousAi.current;
    previousAi.current = { mediaId, hebrewFix: hebrewFixStatus, headings: headingsStatus, bookScan: bookScanStatus };
    if (before.mediaId !== mediaId) return;
    announce(before);
  }, [mediaId, hebrewFixStatus, headingsStatus, bookScanStatus]);

  // ── The on-demand AI actions ───────────────────────────────────────────

  // "Generating" is the ROW's word, not this page's: the work is on the server's
  // queue, so it is still generating after a reload, in another tab, or for a
  // second person looking at the same lesson. `requestingHeadings` covers only
  // the moment between the press and the server's 202.
  // (useQueuedAiAction below.) A book scan's answer holds the row with its
  // status at 'queued', which is what starts the polling above — for a book no
  // one asked a summary of there was no row before.
  const loadedId = media?.id;
  const [generatingHeadings, generateHeadings] = useQueuedAiAction(generateKeyPointHeadings, loadedId, headingsStatus);
  const [scanningBook, startBookScan] = useQueuedAiAction(scanBook, loadedId, bookScanStatus);
  const [generatingSummary, setGeneratingSummary] = useState(false);

  // Books have no transcription step to piggyback on, so the summary needs its
  // own entry point. The refetch right after is what flips the polling loop on:
  // the trigger sets status='pending', and the page then watches until the
  // worker reaches 'done' or 'error'.
  const generateSummary = useCallback(async () => {
    if (!loadedId) return;
    setGeneratingSummary(true);
    const result = await dispatch(triggerTranscriptPipeline(loadedId));
    if (result.meta.requestStatus === "fulfilled") {
      await dispatch(fetchTranscript(transcriptRequest(loadedId)));
    }
    setGeneratingSummary(false);
  }, [dispatch, loadedId, transcriptRequest]);

  // ── Derived ────────────────────────────────────────────────────────────────

  const user = useSelector(selectUser);
  const isText = media?.media_type === mediaTypes.text;
  const keyPointHeadings = transcript?.ai_key_point_headings || [];

  // Available as soon as there's a transcript: if key points are missing (e.g.
  // the auto AI step failed on a long lecture), the server generates them from
  // the existing chunks on demand — so a transcript is all we need here.
  const canGenerateHeadings =
    (transcript?.chunks?.length ?? 0) > 0 ||
    (Array.isArray(transcript?.ai_key_points) && transcript.ai_key_points.length > 0);

  // Ownership, not just role. The server refuses a transcript write from a
  // lecturer who did not upload the item, so testing the role alone here would
  // offer an editor and an AI button that 403 on press.
  const canEditTranscript = canManageMedia(user, media);

  return {
    transcript,
    // How far the book's scan is, for the reader: both screens that show it
    // read it from here.
    bookScan: scanState(transcript),
    generatingHeadings, generateHeadings,
    generatingSummary, generateSummary,
    scanningBook, startBookScan,
    // A summary asked for, or being written. A book scan replaces the text that
    // summary reads, so neither starts while the other runs — the server
    // refuses it too (ALREADY_QUEUED); this keeps the button from offering it.
    summarizing: generatingSummary || (IN_FLIGHT_STATUSES.has(transcriptStatus) && !pollingStalled),
    canScanBook: isText && media?.file_ext === "pdf" && canEditTranscript,
    isText, keyPointHeadings, canEditTranscript, canGenerateHeadings,
    pollingStalled, retryPolling,
  };
};

export default useMediaInsights;
