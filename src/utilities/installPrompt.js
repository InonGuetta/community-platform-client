// Installing the app (PRD MOB-1).
//
// A browser that considers the page installable fires `beforeinstallprompt`
// once, early — often before React has mounted anything to hear it. So this
// module listens from the moment it is imported (main.jsx imports it first),
// keeps the event, and uses it when the menu's item is pressed. It can be used
// once, and it never comes while the app is installed.
//
// `navigator.install()` (Chrome 158, desktop) needs no event: it opens the
// browser's dialog whenever it is pressed — to install the app, or, where it is
// installed already, to open it. It is what answers when there is no event. It
// finds the app by the manifest's `id`, which must therefore stay there.
//
// iOS has no such event: installing there is Share → "הוספה למסך הבית", which
// no page can trigger. The menu item opens instructions there instead.

let deferred = null;

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    // Keep the browser's own mini-infobar from appearing on its own schedule:
    // the app offers installing where a reader looks for it.
    event.preventDefault();
    deferred = event;
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
  });
}

export const canPromptInstall = () => deferred !== null;

// A refusal faster than this was the browser's, not a person closing a dialog:
// both are an AbortError.
const NO_DIALOG_MS = 300;

const installFromBrowser = async () => {
  if (typeof navigator.install !== "function") return "unavailable";
  const asked = performance.now();
  try {
    await navigator.install();
    return "accepted";
  } catch (err) {
    return err?.name === "AbortError" && performance.now() - asked > NO_DIALOG_MS ? "dismissed" : "unavailable";
  }
};

// Opens the browser's dialog. Resolves to "accepted" or "dismissed" — or
// "unavailable" when the browser has none to open. Call it straight from the
// click: the browser opens a dialog only for a press.
export const promptInstall = async () => {
  const event = deferred;
  if (!event) return installFromBrowser();
  deferred = null;
  await event.prompt();
  const choice = await event.userChoice;
  return choice?.outcome ?? "dismissed";
};

// Already running as an installed app — nothing to offer.
export const isStandalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true);

// iPhone or iPad Safari, where only the instructions can help. iPadOS reports
// itself as a Mac, so a Mac with a touch screen counts as an iPad.
export const isIos = (nav = typeof navigator !== "undefined" ? navigator : undefined) => {
  if (!nav) return false;
  const ua = nav.userAgent || "";
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && (nav.maxTouchPoints ?? 0) > 1);
};
