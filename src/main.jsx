// First, before anything renders: the browser may announce that the app can be
// installed (PRD MOB-1) before React has mounted anything to hear it.
import "./utilities/installPrompt";
// The typefaces, before the first paint asks for them (D-27).
import "./theme/fonts";
import React from "react";
import ReactDOM from "react-dom/client";
import { Provider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import { store } from "./store/store";
import ErrorBoundary from "./components/features/ErrorBoundary/ErrorBoundary";
import App from "./App";
import { registerServiceWorker } from "./utilities/serviceWorker";
import { initMonitoring, captureError } from "./utilities/monitoring";
import { fetchMe } from "./store/slicesAndThunks/authSlice/authGet";
import { preloadPageAt } from "./pages";
import { mediaApi } from "./api/mediaApi";
import { startLanguage } from "./i18n/i18n";

// The two things the first screen waits for, asked for together and before React
// has drawn anything. The httpOnly cookie isn't readable from JS, so who is
// signed in is always a question for the server; fetchMe.rejected flips
// `initialized` true, so the pages for a signed-out visitor still render.
store.dispatch(fetchMe());
preloadPageAt(window.location.pathname);
// The archive as it opens, with no filter in the address (api/mediaApi.js).
if (["/", "/archive"].includes(window.location.pathname) && !window.location.search) mediaApi.startArchive();

// The interface's language: Hebrew renders at once, and a remembered or
// browser language replaces it as soon as its strings have loaded. If they
// cannot be fetched, Hebrew stays and the failure is reported.
startLanguage({ onError: (err) => captureError(err, { tags: { area: "language" } }) });

// External error reporting (PRD NFR-1) — only in a build with VITE_SENTRY_DSN,
// and then loaded on the side, without holding up the first render.
initMonitoring();

// ErrorBoundary sits outermost — above the providers — so a crash anywhere in
// the tree (including in the theme or the router) shows a recovery screen
// instead of an empty white page.
// Keeps the app itself on the device so it opens with no network (PRD MOB-2).
registerServiceWorker();

ReactDOM.createRoot(document.getElementById("root")).render(
  <ErrorBoundary>
    <Provider store={store}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Provider>
  </ErrorBoundary>
);
