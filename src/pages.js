import { useEffect } from "react";
import { matchPath } from "react-router-dom";
import { lazyPage } from "./utilities/lazyPage";
import { PagePending } from "./components/pages/auth/ProtectedRoute";
import ArchivePage from "./components/pages/archive/ArchivePage";

// Every page of the app but one, each in a file of its own that is downloaded when it is
// needed (utilities/lazyPage). Together they were one 1.86MB file, so a phone
// opening one lesson downloaded the video room, the calendar and the admin
// screens first.
//
// Importing a page anywhere else puts it back in the main file, silently —
// `npm run check:chunks` fails when that file grows past its limit.

// The archive is the exception: it is where nearly everyone arrives, and what it
// uses is what the other pages use too, so it stays in the main file.
export { ArchivePage };

const page = (load) => lazyPage(load, PagePending);

export const SignIn = page(() => import("./components/pages/auth/SignIn"));
export const SignUp = page(() => import("./components/pages/auth/SignUp"));
export const GoogleCallback = page(() => import("./components/pages/auth/GoogleCallback"));
export const ForgotPassword = page(() => import("./components/pages/auth/ForgotPassword"));
export const ResetPassword = page(() => import("./components/pages/auth/ResetPassword"));
export const VerifyEmail = page(() => import("./components/pages/auth/VerifyEmail"));
export const Unsubscribe = page(() => import("./components/pages/auth/Unsubscribe"));
export const AuthShell = page(() => import("./components/pages/auth/AuthLayout").then((m) => ({ default: m.AuthShell })));
export const ProfilePage = page(() => import("./components/pages/profile/ProfilePage"));
export const MediaViewPage = page(() => import("./components/pages/mediaView/MediaViewPage"));
export const SessionsPage = page(() => import("./components/pages/sessions/SessionsPage"));
export const SessionRoom = page(() => import("./components/pages/sessions/SessionRoom"));
export const UsersPage = page(() => import("./components/pages/users/UsersPage"));
export const CoursesPage = page(() => import("./components/pages/courses/CoursesPage"));
export const MyCoursesPage = page(() => import("./components/pages/courses/MyCoursesPage"));
export const CourseTrackPage = page(() => import("./components/pages/courses/CourseTrackPage"));
export const AdminDashboard = page(() => import("./components/pages/admin/AdminDashboard"));
export const CalendarPage = page(() => import("./components/pages/calendar/CalendarPage"));
export const DonatePage = page(() => import("./components/pages/donate/DonatePage"));
export const DonateResultPage = page(() => import("./components/pages/donate/DonateResultPage"));
export const AskArchivePage = page(() => import("./components/pages/askArchive/AskArchivePage"));
export const NotebookPage = page(() => import("./components/pages/notebook/NotebookPage"));
export const CollectionPage = page(() => import("./components/pages/personal/CollectionPage"));
export const PlaylistPage = page(() => import("./components/pages/personal/PlaylistPage"));
export const DownloadsPage = page(() => import("./components/pages/downloads/DownloadsPage"));
export const CreatorPage = page(() => import("./components/pages/creators/CreatorPage"));
export const GuestLessonPage = page(() => import("./components/pages/guest/GuestLessonPage"));

// ── The page the app was opened on ──────────────────────────────────────────
//
// Fetched as soon as the app's own file runs, alongside "who am I", rather than
// after it: ProtectedRoute renders a page only once it knows the reader. A path
// that is not here simply waits its turn — nothing depends on this list being
// complete.
const OPENED_ON = [
  ["/media/:id", MediaViewPage],
  ["/l/:id", GuestLessonPage],
  ["/ask", AskArchivePage],
  ["/sessions", SessionsPage],
  ["/sessions/:id", SessionRoom],
  ["/my-courses", MyCoursesPage],
  ["/my-courses/:id", CourseTrackPage],
  ["/courses", CoursesPage],
  ["/calendar", CalendarPage],
  ["/profile", ProfilePage],
  ["/users", UsersPage],
  ["/admin", AdminDashboard],
  ["/sign-in", AuthShell, SignIn],
  ["/sign-up", AuthShell, SignUp],
];

export const preloadPageAt = (pathname) => {
  const found = OPENED_ON.find(([path]) => matchPath(path, pathname));
  found?.slice(1).forEach((page) => page.preload());
};

// ── The pages the reader may go to next ─────────────────────────────────────
//
// Fetched one at a time once the page on screen has settled, so that going to
// one is as immediate as it was when they were all in the main file. Only what
// this role can open, and nothing for a reader whose browser asks to save data.
const EVERYONE = [
  MediaViewPage, MyCoursesPage, CourseTrackPage, AskArchivePage, SessionsPage, CalendarPage,
  NotebookPage, CollectionPage, PlaylistPage, DownloadsPage, ProfilePage, CreatorPage, DonatePage,
];
const BY_ROLE = { lecturer: [CoursesPage], admin: [CoursesPage, UsersPage, AdminDashboard] };
const SETTLED_AFTER_MS = 2500;

export const usePreloadedPages = (role) => {
  useEffect(() => {
    if (!role || navigator.connection?.saveData) return undefined;
    let stopped = false;
    const timer = setTimeout(async () => {
      for (const page of [...EVERYONE, ...(BY_ROLE[role] ?? [])]) {
        if (stopped) return;
        await page.preload();
      }
    }, SETTLED_AFTER_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [role]);
};
