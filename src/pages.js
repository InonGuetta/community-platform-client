import { useEffect } from "react";
import { matchPath } from "react-router-dom";
import { lazyPage } from "./utilities/lazyPage";

// Every page of the app, each in a file of its own that is downloaded when it is
// needed (utilities/lazyPage). Together they were one 1.86MB file, so a phone
// opening one lesson downloaded the video room, the calendar and the admin
// screens first.
//
// Importing a page anywhere else puts it back in the main file, silently —
// `npm run check:chunks` fails when that file grows past its limit.

export const SignIn = lazyPage(() => import("./components/pages/auth/SignIn"));
export const SignUp = lazyPage(() => import("./components/pages/auth/SignUp"));
export const GoogleCallback = lazyPage(() => import("./components/pages/auth/GoogleCallback"));
export const ForgotPassword = lazyPage(() => import("./components/pages/auth/ForgotPassword"));
export const ResetPassword = lazyPage(() => import("./components/pages/auth/ResetPassword"));
export const VerifyEmail = lazyPage(() => import("./components/pages/auth/VerifyEmail"));
export const Unsubscribe = lazyPage(() => import("./components/pages/auth/Unsubscribe"));
export const AuthShell = lazyPage(() => import("./components/pages/auth/AuthLayout").then((m) => ({ default: m.AuthShell })));
export const ProfilePage = lazyPage(() => import("./components/pages/profile/ProfilePage"));
export const ArchivePage = lazyPage(() => import("./components/pages/archive/ArchivePage"));
export const MediaViewPage = lazyPage(() => import("./components/pages/mediaView/MediaViewPage"));
export const SessionsPage = lazyPage(() => import("./components/pages/sessions/SessionsPage"));
export const SessionRoom = lazyPage(() => import("./components/pages/sessions/SessionRoom"));
export const UsersPage = lazyPage(() => import("./components/pages/users/UsersPage"));
export const CoursesPage = lazyPage(() => import("./components/pages/courses/CoursesPage"));
export const MyCoursesPage = lazyPage(() => import("./components/pages/courses/MyCoursesPage"));
export const CourseTrackPage = lazyPage(() => import("./components/pages/courses/CourseTrackPage"));
export const AdminDashboard = lazyPage(() => import("./components/pages/admin/AdminDashboard"));
export const CalendarPage = lazyPage(() => import("./components/pages/calendar/CalendarPage"));
export const DonatePage = lazyPage(() => import("./components/pages/donate/DonatePage"));
export const DonateResultPage = lazyPage(() => import("./components/pages/donate/DonateResultPage"));
export const AskArchivePage = lazyPage(() => import("./components/pages/askArchive/AskArchivePage"));
export const NotebookPage = lazyPage(() => import("./components/pages/notebook/NotebookPage"));
export const CollectionPage = lazyPage(() => import("./components/pages/personal/CollectionPage"));
export const PlaylistPage = lazyPage(() => import("./components/pages/personal/PlaylistPage"));
export const DownloadsPage = lazyPage(() => import("./components/pages/downloads/DownloadsPage"));
export const CreatorPage = lazyPage(() => import("./components/pages/creators/CreatorPage"));
export const GuestLessonPage = lazyPage(() => import("./components/pages/guest/GuestLessonPage"));

// ── The page the app was opened on ──────────────────────────────────────────
//
// Fetched as soon as the app's own file runs, alongside "who am I", rather than
// after it: ProtectedRoute renders a page only once it knows the reader. A path
// that is not here simply waits its turn — nothing depends on this list being
// complete.
const OPENED_ON = [
  ["/", ArchivePage],
  ["/archive", ArchivePage],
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
  ArchivePage, MediaViewPage, MyCoursesPage, CourseTrackPage, AskArchivePage, SessionsPage, CalendarPage,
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
