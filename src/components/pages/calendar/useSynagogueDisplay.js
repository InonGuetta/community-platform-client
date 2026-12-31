import { useEffect, useRef, useState } from "react";

// The synagogue display's state. Opening it also asks the browser for the full
// screen; where that is refused or not offered (an iPhone), the display still
// covers the whole page. Esc in a full screen is the browser's own and reaches
// no key handler, so leaving the full screen closes the display too. One that
// was already full screen when it opened is left so when it closes. `rolling` is
// the reader's choice of a list that rolls, on a screen of any size.
export const useSynagogueDisplay = () => {
  const [open, setOpen] = useState(false);
  const [rolling, setRolling] = useState(false);
  const entered = useRef(false);

  useEffect(() => {
    if (!open) return undefined;
    const onChange = () => { if (!document.fullscreenElement) setOpen(false); };
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      if (entered.current && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      entered.current = false;
    };
  }, [open]);

  const show = (choice) => {
    setRolling(choice.rolling);
    setOpen(true);
    if (document.fullscreenElement || !document.fullscreenEnabled) return;
    entered.current = true;
    document.documentElement.requestFullscreen().catch(() => { entered.current = false; });
  };

  return { open, rolling, show, hide: () => setOpen(false) };
};
