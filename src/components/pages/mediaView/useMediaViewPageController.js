import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useParams, useSearchParams } from "react-router-dom";
import { openingPageFrom, TIME_PARAM } from "../../../utilities/deepLink";
import { fetchOneMedia } from "../../../store/slicesAndThunks/mediaSlice/mediaGet";
import { fetchBookmarks } from "../../../store/slicesAndThunks/bookmarksSlice/bookmarksGet";
import { createBookmark } from "../../../store/slicesAndThunks/bookmarksSlice/bookmarksPost";
import { clearSelectedItem, markHistoryStale } from "../../../store/slicesAndThunks/mediaSlice/mediaSlice";
import { playInBar, closeBar, barHoldsAnother } from "../../../store/slicesAndThunks/nowPlayingSlice/nowPlayingSlice";
import { selectNowPlayingItem } from "../../../store/selectors/nowPlayingSelectors";
import { mediaApi } from "../../../api/mediaApi";
import { selectSelectedMedia } from "../../../store/selectors/mediaSelectors";
import { selectBookmarksByMediaId } from "../../../store/selectors/bookmarksSelectors";
import useTakeOver from "../../features/NowPlaying/useTakeOver";
import usePlaybackProgress from "../../features/MediaPlayer/usePlaybackProgress";
import useMediaInsights from "./useMediaInsights";
import useMediaLike from "./useMediaLike";
import useMediaSave from "./useMediaSave";
import useCourseTrackForLesson from "./useCourseTrackForLesson";
import { transcriptCues } from "../../../utilities/transcriptTiming";
import { selectUser } from "../../../store/selectors/authSelectors";
import { useAdminView } from "../../layout/useAdminView";
import { showsStatusBadge } from "../../features/MediaTile/tileActions";

// Everything on this page that dispatches, selects or derives from the server's
// data. The page component keeps only what is genuinely presentational — which
// tab is open, whether a dialog is showing, which layout a media type gets —
// and receives the rest from here.
//
// The split had drifted: the component held seven pieces of state, dispatched
// six thunks of its own and read two selectors directly, so "page logic lives in
// the controller" was true of the half that happened to be written first. A
// reader following the convention looked in the wrong file.
//
// The line used here: **does it dispatch or select?** If yes it belongs in this
// file. `playerRef` deliberately fails that test and stays in the component,
// because a ref has to be created where the element it points at is rendered.

const useMediaViewPageController = () => {
  const dispatch = useDispatch();
  const { id } = useParams();

  const media = useSelector(selectSelectedMedia);

  // Everything behind the summary / chapters / transcript tabs is a hook of its
  // own, because the notebook's source preview shows the same block
  // and the polling loop inside it is not something to keep two copies of.
  const insights = useMediaInsights(id, media);

  // This is a selector FACTORY: calling it inline built a fresh createSelector
  // on every render, so its memoisation never applied. Here that mattered — it
  // ends in .filter(), which returns a new array each call, so useSelector saw
  // a new reference after every action dispatched anywhere in the app and
  // re-rendered this page and its whole subtree. Memoising per id keeps one
  // instance alive, which then returns a stable reference while the underlying
  // list is unchanged.
  const selectBookmarks = useMemo(() => selectBookmarksByMediaId(id), [id]);
  const bookmarks = useSelector(selectBookmarks);

  // Resume Playback: the saved position (seconds) from a previous viewing,
  // fetched and saved through usePlaybackProgress — the hook the bottom player
  // saves with too (D-145). The player seeks there once it's ready.
  const { resumePosition, reportProgress, saveNow } = usePlaybackProgress(id);

  // Taking over from the bottom player (D-145): where the bar was, whether it
  // was playing and at what speed, when it was playing this lesson.
  const takenOver = useTakeOver(id);

  useEffect(() => {
    dispatch(clearSelectedItem());
    if (id) {
      dispatch(fetchOneMedia(id));
      dispatch(fetchBookmarks(id));
    }
  }, [dispatch, id]);

  // A visit, for the history and the archive's hero (server migration 055):
  // once the lesson has loaded — never for one that answered 404 — and once per
  // lesson opened. Not worth a word to the reader if it fails: the page works
  // the same, and the history simply misses this one opening.
  const loadedId = media && String(media.id) === String(id) ? media.id : null;
  useEffect(() => {
    if (!loadedId) return;
    mediaApi.recordView(loadedId).then(() => dispatch(markHistoryStale())).catch(() => {});
  }, [loadedId, dispatch]);

  const handleCreateBookmark = (timestampSeconds, note) =>
    dispatch(createBookmark({ mediaId: Number(id), timestampSeconds, note }));

  // The same action for a book. A separate function rather than a nullable
  // argument on the one above, because the two anchor in DIFFERENT coordinate
  // spaces — seconds and character offsets — and one function taking either is
  // one call site away from sending an offset as a timestamp.
  //
  // Takes the whole anchor as an object. The reader produces one of three
  // shapes now — a passage in the extracted text, a paragraph, or a rectangle on
  // a page of the original — and spreading it keeps this function from having to
  // know which, or from growing a positional argument per field. `truncated` is
  // the viewer's own UI concern and is dropped here rather than sent.
  const handleCreateTextBookmark = ({
    chunkId, charPosition, charEnd, quotedText, note, pageNumber, rect,
  }) =>
    dispatch(createBookmark({
      mediaId: Number(id),
      chunkId,
      charPosition,
      charEnd,
      quotedText,
      note,
      pageNumber,
      rect,
    }));

  // Where the reader should scroll. Set by clicking a bookmark, and the object
  // wrapper is deliberate: clicking the SAME bookmark twice must scroll again,
  // and a bare value would be an unchanged one the effect ignores.
  //
  // It carries the BOOKMARK, not its offset. The reader resolves the paragraph
  // through chunk_id, which is a fact the row carries, rather than by searching
  // for a chunk whose range contains the offset — a search that still finds
  // something after a book is re-extracted, and finds the wrong thing.
  //
  // `?page=` seeds it, and that is the whole of "open the book where I was".
  // A page from a link is a place in exactly the sense a bookmark is, so it is
  // expressed in the shape the viewer already resolves — page and no rectangle,
  // which is what it does for a bookmark that names a page and nothing finer.
  // No second mechanism, and no second thing to keep in step.
  //
  // Read once, in the initialiser: a link is a starting position, not a leash.
  // Re-reading it would drag a reader who has scrolled on back to where they
  // arrived, every time anything re-rendered.
  const [searchParams] = useSearchParams();
  const [readerTarget, setReaderTarget] = useState(() => {
    const page = openingPageFrom(searchParams);
    return page ? { bookmark: { page_number: page } } : null;
  });
  // Clicking a bookmark afterwards simply replaces it — last one wins, which is
  // the right precedence and costs nothing to arrange.
  const jumpToBookmark = (bookmark) => setReaderTarget({ bookmark });

  // The page the reader is showing, as it reports it while scrolling. A note
  // started from this page points at it — see useLessonNotebook. Null until a
  // document has been laid out, and for a recording, which has no pages.
  const [readerPage, setReaderPage] = useState(null);
  useEffect(() => { setReaderPage(null); }, [id]);

  // ── Playback position ──────────────────────────────────────────────────────

  const [currentTime, setCurrentTime] = useState(0);

  // Smart-search deep link: /media/:id?t=SECONDS starts the player there. An
  // explicit link wins over Resume Playback; a handover from the bottom player
  // is fresher than the saved position, which may be ten seconds behind it;
  // otherwise the saved position, so the player picks up where the viewer left off.
  const seekOnReady = Number(searchParams.get(TIME_PARAM)) || takenOver?.position || resumePosition;
  // A lesson that was playing in the bar goes on playing here, at its speed.
  const playOnReady = Boolean(takenOver?.playing);
  const initialRate = takenOver?.rate || null;

  // currentTime updates on every report of the player — each second, and as each
  // sentence begins — because the transcript, the notes panel and the share
  // dialog all show it; the DB write is throttled, because they are not the
  // same need. Failures are silent — losing a position is not worth a toast.
  const handlePlayerProgress = useCallback((seconds) => {
    setCurrentTime(seconds);
    reportProgress(seconds);
  }, [reportProgress]);

  // ── The course's track (PRD CRS-1, CRS-3) ──────────────────────────────────
  //
  // When a recording ends, its last position is saved at once rather than at
  // the next ten-second mark that will never come — that save is what marks
  // the lesson finished (completed_at, migration 043) — and the page moves on
  // to the course's next lesson after a countdown.
  const courseTrack = useCourseTrackForLesson(media);
  const currentTimeRef = useRef(0);
  useEffect(() => { currentTimeRef.current = currentTime; }, [currentTime]);
  // The lesson's tags changed from its page (accepting a proposed tag, PRD
  // ARCH-4) — read it again so the tags under the summary are the new ones.
  const refreshMedia = useCallback(() => dispatch(fetchOneMedia(id)), [dispatch, id]);

  const handlePlayerEnded = useCallback(() => {
    const end = Math.max(currentTimeRef.current, Number(media?.duration_seconds) || 0);
    saveNow(end);
    courseTrack.handleEnded();
  }, [saveNow, media?.duration_seconds, courseTrack]);

  // The reader left this page while the lesson played: it goes on in the
  // bottom player, from this second and at this speed (the reverse of
  // useTakeOver). Not when the page they went to is another lesson's — that
  // one plays on its own page, and two at once is what the bar exists to avoid.
  // The address is already the destination when the player unmounts.
  const handleLeaveWhilePlaying = (start) => {
    if (!media || window.location.pathname.startsWith("/media/")) return;
    dispatch(playInBar({ ...media, start }));
  };

  // This lesson started playing while the bottom player holds another one:
  // that one is done with, so the bar closes (and saves where it was). Only on
  // playing — opening a lesson's page to read about it leaves the bar playing.
  const barItem = useSelector(selectNowPlayingItem);
  const handleStartPlaying = () => {
    if (barHoldsAnother(barItem, id)) dispatch(closeBar());
  };

  // ── Likes ──────────────────────────────────────────────────────────────────

  // Each in a hook of its own because the actions bar they feed is also rendered
  // by the notebook's source preview, which has no controller to ask.
  const { isLiked, toggleLike } = useMediaLike(media?.id);

  // ── Saves ──────────────────────────────────────────────────────────────────

  const { isSaved, toggleSave } = useMediaSave(media?.id);

  // ── Captions and the scrolling transcript (PRD MOB-5, MOB-6) ───────────────
  //
  // { cues, precise } or null — one derivation for the player's captions, the
  // transcript tab and the captions download, so the three cannot disagree
  // about when a sentence is said. Rebuilt only when the transcript changes
  // (an edit, a Hebrew fix), not on every tick of the player.
  const transcript = insights.transcript;
  const isText = insights.isText;
  const captions = useMemo(() => (isText ? null : transcriptCues(transcript)), [isText, transcript]);

  // ── The draft / public badge in the header (D-07, D-66) ────────────────────
  //
  // Admin-only in the mockups: shown while "תצוגת מנהל" is on, to whoever may
  // manage this lesson — the archive tile's own rule, so the two agree.
  const user = useSelector(selectUser);
  const { showAdmin } = useAdminView();
  const showStatusBadge = Boolean(media) && showsStatusBadge({ user, item: media, showAdmin });

  return {
    media, bookmarks, showStatusBadge,
    handleCreateTextBookmark, readerTarget, jumpToBookmark,
    readerPage, handleReaderPageChange: setReaderPage,
    seekOnReady, playOnReady, initialRate, currentTime, handlePlayerProgress,
    handlePlayerEnded, handleLeaveWhilePlaying, handleStartPlaying, courseTrack, refreshMedia,
    handleCreateBookmark,
    isLiked, toggleLike,
    isSaved, toggleSave,
    captions,
    // Spread rather than nested, so the page keeps reading `isText` and the
    // rest straight off the controller as it always has.
    ...insights,
  };
};

export default useMediaViewPageController;
