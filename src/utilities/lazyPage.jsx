import { lazy, useState } from "react";

// A page that is downloaded when it is needed, not with the app.
//
// React.lazy with two things it lacks:
//   • `Page.preload()` — fetch the page's file before anyone goes there. A page
//     already fetched renders at once, with no loading state in between: lazy()
//     alone suspends on its first render even when the file is in memory.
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

export const lazyPage = (load) => {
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

  const Deferred = lazy(() => fetchPage().catch(recover));

  const Page = (props) => {
    "use no memo"; // The compiler lifts the initialiser below out to the module, where Loaded and Deferred do not exist.
    // Chosen once per visit. Swapping one for the other when the file arrives
    // would unmount the page and lose whatever was typed in it.
    const [Component] = useState(() => Loaded ?? Deferred);
    return <Component {...props} />;
  };

  // Fetching early is a favour; failing at it is not an error. The visit itself
  // tries again and reports.
  Page.preload = () => fetchPage().catch(() => {});
  return Page;
};
