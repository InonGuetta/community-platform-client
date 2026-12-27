import { useEffect, useState } from "react";

// A page that is downloaded when it is needed, not with the app.
//
// Not React.lazy, because of its loading state: once a Suspense fallback has been
// shown, React 19 holds the page back until 300ms have passed, and the page asks
// for its data only when it appears. Measured on the archive, 2026-12-27: that
// alone made the split app slower than the single file it replaced. Here the page
// is drawn the moment its file is in — at once, if it was preloaded.
//
// `Pending` is what stands in until then. Also here:
//   • `Page.preload()` — fetch the page's file before anyone goes there.
//   • a file that no longer exists. Built files are named by their content, so
//     after a deploy a tab left open asks for names the server has dropped. The
//     app is loaded again, once, and the new names come with it.

const RELOADED_AT = "pageFileReloadAt";
// One reload is the cure for an old tab. If the file is still missing straight
// after it, the fault is another one, and the error screen should say so.
const RELOAD_AGAIN_AFTER_MS = 60_000;

/** Whether reloading is worth trying — and, if so, notes that it was tried. */
export const shouldReloadFor = ({ online, storage, now }) => {
  if (!online) return false;
  try {
    if (now - Number(storage.getItem(RELOADED_AT) ?? 0) < RELOAD_AGAIN_AFTER_MS) return false;
    storage.setItem(RELOADED_AT, String(now));
    return true;
  } catch {
    // Without storage there is no telling a first reload from the tenth.
    return false;
  }
};

const recover = (err) => {
  if (!shouldReloadFor({ online: navigator.onLine, storage: window.sessionStorage, now: Date.now() })) throw err;
  window.location.reload();
  // Never settles: the loading state stays up until the browser takes over.
  return new Promise(() => {});
};

export const lazyPage = (load, Pending) => {
  let Loaded = null;
  let pending = null;

  const fetchPage = () => {
    pending ??= load().then(
      (module) => {
        Loaded = module.default;
        return module;
      },
      (err) => {
        // Not kept: the next attempt may have a connection.
        pending = null;
        throw err;
      }
    );
    return pending;
  };

  const Page = (props) => {
    "use no memo"; // The compiler lifts what reads Loaded out to the module, where it does not exist.
    const [ready, setReady] = useState(() => Loaded !== null);
    const [failure, setFailure] = useState(null);
    useEffect(() => {
      if (ready) return undefined;
      let gone = false;
      fetchPage().catch(recover).then(
        () => { if (!gone) setReady(true); },
        (err) => { if (!gone) setFailure(err); }
      );
      return () => { gone = true; };
    }, [ready]);

    // During render, so the error boundary shows it like any page that broke.
    if (failure) throw failure;
    return ready ? <Loaded {...props} /> : <Pending />;
  };

  // Fetching early is a favour; failing at it is not an error. The visit itself
  // tries again and reports.
  Page.preload = () => fetchPage().catch(() => {});
  return Page;
};
