import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { miniSize, riseFor } from "./pageMiniRise";
import { PAGE_PLAYER_VARS } from "../../layout/shellGeometry";

// When the lesson page's small player is there, and where (D-149). pageMiniRise
// says how far up it is for a scroll position; this follows the scroll and
// writes the answer to CSS variables on <html>, so a frame of scrolling moves
// the bar, and the dock standing on it, without rendering anything in React.
//
//   armed  the lesson has been playing since the big player was last in view.
//          A lesson nobody started brings up nothing; one paused from the small
//          player keeps it — its play button is the way to go on — until the
//          reader is back at the big one.
//   past   some of it is above the screen's edge.

const root = () => document.documentElement;
const clearVars = () => Object.values(PAGE_PLAYER_VARS).forEach((name) => root().style.removeProperty(name));

const usePageMiniPlayer = ({ enabled, playing, type, boxRef }) => {
  const theme = useTheme();
  const wide = useMediaQuery(theme.breakpoints.up("md"), { noSsr: true });
  const [armed, setArmed] = useState(false);
  const [past, setPast] = useState(false);

  useEffect(() => {
    if (enabled && playing) setArmed(true);
    else if (!enabled || !past) setArmed(false);
  }, [enabled, playing, past]);

  // Layout effect: the variables are in place before the first paint that
  // shows the bar, so it never flashes at its full height.
  useLayoutEffect(() => {
    if (!armed) return undefined;
    const { row, window: pictureHeight, room } = miniSize(type, wide);
    const height = row + pictureHeight;

    const place = () => {
      const box = boxRef.current;
      if (!box) return;
      const rise = riseFor({
        playerBottom: box.getBoundingClientRect().bottom,
        scrollLeft: root().scrollHeight - window.innerHeight - window.scrollY,
        height,
      });
      root().style.setProperty(PAGE_PLAYER_VARS.shown, String(rise / height));
      // The picture stands on the row and comes up first; the dock moves only
      // once the row itself is on the screen.
      root().style.setProperty(PAGE_PLAYER_VARS.row, `${Math.max(0, rise - pictureHeight)}px`);
      setPast(rise > 0);
    };

    root().style.setProperty(PAGE_PLAYER_VARS.room, `${room}px`);
    place();
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
      clearVars();
      setPast(false);
    };
  }, [armed, type, wide, boxRef]);

  const dismiss = useCallback(() => setArmed(false), []);

  return { shown: armed && past, dismiss };
};

export default usePageMiniPlayer;
