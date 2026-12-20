import { useEffect, useState, useMemo } from "react";
import { Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { ThemeProvider, CssBaseline, Box, GlobalStyles } from "@mui/material";
import { buildTheme } from "./theme/theme";
import { useLanguage } from "./i18n/useLanguage";
import { useAccountLanguageSync } from "./components/layout/useAccountLanguage";
import { ColorModeContext } from "./theme/colorMode";
import AppHeader from "./components/layout/navbar/AppHeader";
import Dock from "./components/layout/navbar/Dock";
import PageContainer from "./components/layout/PageContainer";
import NowPlayingBar from "./components/features/NowPlaying/NowPlayingBar";
import { useBottomChrome } from "./components/layout/useBottomChrome";
import { bottomChromeStyles } from "./components/layout/shellGeometry";
import { pageWidthFor } from "./components/layout/pageWidth";
import { AdminViewContext, readAdminView, saveAdminView } from "./components/layout/adminView";
import PendingRoleBanner from "./components/layout/navbar/PendingRoleBanner";
import GlobalSnackbar from "./components/features/Notification/GlobalSnackbar";
import WelcomeAvatarDialog from "./components/features/Avatar/WelcomeAvatarDialog";
import ProtectedRoute from "./components/pages/auth/ProtectedRoute";
import SignIn from "./components/pages/auth/SignIn";
import SignUp from "./components/pages/auth/SignUp";
import GoogleCallback from "./components/pages/auth/GoogleCallback";
import ForgotPassword from "./components/pages/auth/ForgotPassword";
import ResetPassword from "./components/pages/auth/ResetPassword";
import VerifyEmail from "./components/pages/auth/VerifyEmail";
import Unsubscribe from "./components/pages/auth/Unsubscribe";
import { AuthShell } from "./components/pages/auth/AuthLayout";
import ProfilePage from "./components/pages/profile/ProfilePage";
import ArchivePage from "./components/pages/archive/ArchivePage";
import MediaViewPage from "./components/pages/mediaView/MediaViewPage";
import SessionsPage from "./components/pages/sessions/SessionsPage";
import SessionRoom from "./components/pages/sessions/SessionRoom";
import UsersPage from "./components/pages/users/UsersPage";
import CoursesPage from "./components/pages/courses/CoursesPage";
import MyCoursesPage from "./components/pages/courses/MyCoursesPage";
import AdminDashboard from "./components/pages/admin/AdminDashboard";
import CalendarPage from "./components/pages/calendar/CalendarPage";
import DonatePage from "./components/pages/donate/DonatePage";
import AskArchivePage from "./components/pages/askArchive/AskArchivePage";
import DonateResultPage from "./components/pages/donate/DonateResultPage";
import NotebookPage from "./components/pages/notebook/NotebookPage";
import CollectionPage from "./components/pages/personal/CollectionPage";
import PlaylistPage from "./components/pages/personal/PlaylistPage";
import DownloadsPage from "./components/pages/downloads/DownloadsPage";
import CreatorPage from "./components/pages/creators/CreatorPage";
import CourseTrackPage from "./components/pages/courses/CourseTrackPage";
import GuestLessonPage from "./components/pages/guest/GuestLessonPage";
import { CREATOR_ROUTE } from "./utilities/creatorPage";
import { NOTEBOOK_SHELF, COLLECTION_SHELVES, SAVED_LIST_ROUTE, DOWNLOADS_SHELF } from "./components/layout/personalShelves";
import { fetchMe } from "./store/slicesAndThunks/authSlice/authGet";
import { claimOfflineLessons } from "./store/slicesAndThunks/offlineSlice/offlineGet";
import { selectUser } from "./store/selectors/authSelectors";

// Pages that render WITHOUT the header, the dock and the page container: they are reached by someone who
// is not signed in, and the recovery three by someone who by definition cannot
// be — a nav bar full of links they would be redirected away from is noise on
// the one screen that has to be simple.
const AUTH_PATHS = [
  "/sign-in",
  "/sign-up",
  "/auth/google/callback",
  "/auth/callback",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  // From a notification mail, often signed out — the navbar would also start
  // polling the bell for a session that is not there.
  "/unsubscribe",
];
// The ones drawn in AuthShell (form beside the photo) — all but the OAuth returns.
const AUTH_SHELL_PATHS = ["/sign-in", "/sign-up", "/forgot-password", "/reset-password", "/verify-email", "/unsubscribe"];

// A lesson made public, opened by a guest (PRD COM-3b): its own header, with
// no navigation bar whose every link would send a guest to sign in.
const GUEST_LESSON_ROUTE = "/l/:id";
const isGuestPath = (pathname) => pathname.startsWith("/l/");

// The live session room (/sessions/:id) lays out the whole screen, and the
// dock would sit over its video controls (D-24).
const isSessionRoom = (pathname) => /^\/sessions\/[^/]+/.test(pathname);

// Mac-style page transition: each time the route changes, the new page slides
// in gradually from the side with a fade. Keying off the pathname remounts this
// wrapper so the CSS animation replays on every navigation.
const PageTransition = ({ pathname, children }) => (
  <Box
    key={pathname}
    sx={{
      // Flowing but snappy: shorter duration, blur clears early so content is
      // crisp for most of the motion, and a soft decelerating settle at the end.
      animation: "pageSlide 0.55s cubic-bezier(0.22, 1, 0.36, 1) both",
      willChange: "opacity, transform, filter",
      "@keyframes pageSlide": {
        // RTL: enter from the leading (left) edge to mirror the LTR feel.
        "0%": { opacity: 0, transform: "translateX(-24px) scale(0.99)", filter: "blur(4px)" },
        "45%": { opacity: 1, filter: "blur(0px)" },
        "100%": { opacity: 1, transform: "translateX(0) scale(1)", filter: "blur(0px)" },
      },
    }}
  >
    {children}
  </Box>
);

// The colour preference is a per-browser convenience: when storage is
// unavailable the app simply starts light and forgets the choice on reload.
const readColorMode = () => {
  try {
    return localStorage.getItem("colorMode") === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
};

const saveColorMode = (mode) => {
  try {
    localStorage.setItem("colorMode", mode);
  } catch {
    // Not saved — the mode still applies for this visit.
  }
};

// Every page in the shell sits in the one column (PageContainer, D-13); the
// sign-in pages and a guest's lesson lay themselves out.
const ShellColumn = ({ on, children, ...column }) => (on ? <PageContainer {...column}>{children}</PageContainer> : children);

const CreatorPageByName = () => <CreatorPage key={useParams().name} />;

const App = () => {
  const dispatch = useDispatch();
  const location = useLocation();
  const { pathname } = location;
  const user = useSelector(selectUser);

  // Opt-in dark mode: defaults to light (existing experience unchanged) and only
  // flips when the user toggles it. Persisted so the choice survives reloads.
  // Wrapped, because localStorage can THROW — site data blocked by a policy or
  // an older private mode — and this runs while App renders, so an unguarded
  // read left the whole application unmounted: a blank page over a preference.
  const [mode, setMode] = useState(readColorMode);
  // The theme's direction follows the interface's language, as <html dir> does.
  const { direction } = useLanguage();
  // A signed-in account's language (users.locale) and this browser's, in step.
  useAccountLanguageSync();
  const theme = useMemo(() => buildTheme(mode, direction), [mode, direction]);
  const colorMode = useMemo(
    () => ({
      mode,
      toggle: () =>
        setMode((prev) => {
          const next = prev === "dark" ? "light" : "dark";
          saveColorMode(next);
          return next;
        }),
    }),
    [mode]
  );

  // "תצוגת מנהל" (D-07): a display preference, on by default, per browser.
  // useAdminView adds who may use it; this only holds the choice.
  const [adminEnabled, setAdminEnabled] = useState(readAdminView);
  const adminView = useMemo(
    () => ({
      enabled: adminEnabled,
      toggle: () =>
        setAdminEnabled((prev) => {
          saveAdminView(!prev);
          return !prev;
        }),
    }),
    [adminEnabled]
  );

  // The shell — header, the banner under it, the page column and the dock — on
  // every page but the sign-in ones and a guest's lesson, which have their own.
  const withShell = !AUTH_PATHS.includes(pathname) && !isGuestPath(pathname);
  const withDock = withShell && Boolean(user) && !isSessionRoom(pathname);
  // The bottom player (D-145) lives where the dock does — mounted once, here,
  // so it plays on across every route inside the shell. While it is open the
  // dock stands on it and every page's foot grows by its height.
  const chrome = useBottomChrome();

  useEffect(() => {
    // The httpOnly cookie isn't readable from JS, so we always ask the server who we are
    // on first mount. fetchMe.rejected flips `initialized` true so unauth pages still render.
    dispatch(fetchMe());
  }, [dispatch]);

  // The lessons saved on this device for listening offline belong to whoever is
  // signed in — or are deleted, when someone else saved them (PRD MOB-2).
  const userId = user?.id;
  useEffect(() => {
    if (userId != null) dispatch(claimOfflineLessons(userId));
  }, [dispatch, userId]);

  return (
    <ColorModeContext.Provider value={colorMode}>
      <AdminViewContext.Provider value={adminView}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {/* What the foot of the screen covers, as --bottom-chrome, and the
            scroll padding that keeps a focused field or a jumped-to place
            above the dock (QA 2026-11-29 §10). */}
        <GlobalStyles styles={bottomChromeStyles(withDock ? chrome.dockOffset : null, theme)} />
        {/* The banner sits directly under the header, on every signed-in page,
            and outside the page-transition wrapper so it does not slide in and
            out on every navigation — it is a standing state, not page content. */}
        {withShell && (
          <>
            <AppHeader />
            <PendingRoleBanner />
          </>
        )}
        {/* One key for every page in AuthShell, so the slide does not tear the
            frame down — and its photo with it — on a move between them. */}
        <PageTransition pathname={AUTH_SHELL_PATHS.includes(pathname) ? "auth-shell" : pathname}>
          <ShellColumn on={withShell} width={pageWidthFor(pathname)} dockClearance={withDock} clearance={chrome.clearance}>
          <Routes location={location}>
          {/* The pages of the way in share one frame, AuthShell, which holds the
              photo: moving between them changes only the form beside it. */}
          <Route element={<AuthShell />}>
            <Route path="/sign-in" element={<SignIn />} />
            <Route path="/sign-up" element={<SignUp />} />
            {/* Recovery, unprotected by necessity: whoever needs these cannot
                sign in. The token in the URL is the credential. */}
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            {/* Public, like /verify-email: followed from a notification mail. */}
            <Route path="/unsubscribe" element={<Unsubscribe />} />
          </Route>
          <Route path="/auth/google/callback" element={<GoogleCallback />} />
          {/* Apple and LinkedIn return here. The page is the same: the server has
              already set the session cookie, and all that is left is to load the
              user and go on. */}
          <Route path="/auth/callback" element={<GoogleCallback />} />
          {/* Public, like the two above: a lesson its lecturer opened to anyone
              with the link (PRD COM-3b). The API decides what is public. */}
          <Route path={GUEST_LESSON_ROUTE} element={<GuestLessonPage />} />
          <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="/" element={<Navigate to="/archive" replace />} />
          <Route path="/archive" element={<ProtectedRoute><ArchivePage /></ProtectedRoute>} />
          <Route path="/media/:id" element={<ProtectedRoute><MediaViewPage /></ProtectedRoute>} />
          <Route path="/ask" element={<ProtectedRoute><AskArchivePage /></ProtectedRoute>} />
          {/* A lecturer's page (PRD ATTR-10). Keyed by the name, so going from
              one lecturer to another starts the page — and its filters — afresh. */}
          <Route path={CREATOR_ROUTE} element={<ProtectedRoute><CreatorPageByName /></ProtectedRoute>} />
          <Route path="/sessions" element={<ProtectedRoute><SessionsPage /></ProtectedRoute>} />
          {/* By id, not by room token. The token is a credential the server
              hands out only to a caller it has decided may enter — putting it in
              the URL made it a shared secret that was also published in the
              sessions list and kept in browser history. */}
          <Route path="/sessions/:id" element={<ProtectedRoute><SessionRoom /></ProtectedRoute>} />
          <Route path="/users" element={<ProtectedRoute allowedRoles={["admin"]}><UsersPage /></ProtectedRoute>} />
          {/* Lecturers manage their own courses here, so this is not admin-only —
              the page itself hides the controls for courses they do not teach. */}
          <Route path="/courses" element={<ProtectedRoute allowedRoles={["lecturer", "admin"]}><CoursesPage /></ProtectedRoute>} />
          {/* The student's side of the same feature, and a separate route rather
              than a mode of the one above: that page manages courses, this one
              answers "what am I in". Open to everyone — a lecturer may also be
              enrolled in someone else's course. */}
          <Route path="/my-courses" element={<ProtectedRoute><MyCoursesPage /></ProtectedRoute>} />
          {/* One course as a track (PRD CRS-1, CRS-2): its lessons in order with
              the reader's progress. The lecturer arranges the order here too. */}
          <Route path="/my-courses/:id" element={<ProtectedRoute><CourseTrackPage /></ProtectedRoute>} />
          <Route path="/admin" element={<ProtectedRoute allowedRoles={["admin"]}><AdminDashboard /></ProtectedRoute>} />
          <Route path="/calendar" element={<ProtectedRoute><CalendarPage /></ProtectedRoute>} />
          <Route path="/donate" element={<ProtectedRoute><DonatePage /></ProtectedRoute>} />
          {/* Where Stripe returns a donor after their bank's check (PRD PAY-1). */}
          <Route path="/donate/result" element={<ProtectedRoute><DonateResultPage /></ProtectedRoute>} />
          {/* The personal shelves take their paths from personalShelves.js, the
              same file the navigation builds its links from — so a path can no
              longer be changed on one side only, which used to leave the link
              falling through to the "*" catch-all with no error anywhere. */}
          <Route path={NOTEBOOK_SHELF.path} element={<ProtectedRoute><NotebookPage /></ProtectedRoute>} />
          {COLLECTION_SHELVES.map((shelf) => (
            <Route
              key={shelf.path}
              path={shelf.path}
              element={<ProtectedRoute><CollectionPage shelf={shelf} /></ProtectedRoute>}
            />
          ))}
          {/* One saved list, opened from the cards on the saved shelf. Its path
              is built from that shelf's own, in personalShelves.js. */}
          <Route path={SAVED_LIST_ROUTE} element={<ProtectedRoute><PlaylistPage /></ProtectedRoute>} />
          {/* The one page that opens with no server: where the app goes when it
              cannot reach one (PRD MOB-2). */}
          <Route path={DOWNLOADS_SHELF.path} element={<ProtectedRoute offlineOk><DownloadsPage /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/archive" replace />} />
        </Routes>
          </ShellColumn>
        </PageTransition>
        {withDock && <Dock bottom={chrome.dockBottom} />}
        {/* In a live session's room it closes: a lecture playing over a call. */}
        {withShell && Boolean(user) && <NowPlayingBar closeHere={!withDock} />}
        {/* A profile picture, offered once right after signing up. */}
        <WelcomeAvatarDialog />
        <GlobalSnackbar />
      </ThemeProvider>
      </AdminViewContext.Provider>
    </ColorModeContext.Provider>
  );
};

export default App;
