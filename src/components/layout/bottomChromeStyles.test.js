import { test, expect } from "vitest";
import { bottomChromeStyles, bottomChromeFor, HEADER_HEIGHT } from "./shellGeometry";
import { buildTheme } from "../../theme/theme";

// QA 2026-11-29 §10: the floating dock covered buttons the browser had just
// scrolled to. What the browser scrolls into view now stops above it.
const theme = buildTheme("light");
const md = theme.breakpoints.up("md");

test("with the dock: the variable is its room, plus the phone's inset, and the page scrolls short of it", () => {
  const styles = bottomChromeStyles(bottomChromeFor(null).dockOffset, theme);
  expect(styles[":root"]["--bottom-chrome"]).toBe("calc(96px + var(--page-player-row, 0px) + env(safe-area-inset-bottom, 0px))");
  expect(styles[md][":root"]["--bottom-chrome"]).toBe("calc(112px + var(--page-player-row, 0px) + env(safe-area-inset-bottom, 0px))");
  expect(styles.html.scrollPaddingBottom).toBe("var(--bottom-chrome)");
  expect(styles.html.scrollPaddingTop).toBe(`${HEADER_HEIGHT + 8}px`);
});

test("the bottom player makes the room taller", () => {
  const styles = bottomChromeStyles(bottomChromeFor("audio").dockOffset, theme);
  expect(styles[md][":root"]["--bottom-chrome"]).toBe("calc(184px + var(--page-player-row, 0px) + env(safe-area-inset-bottom, 0px))");
});

test("no dock, no room", () => {
  expect(bottomChromeStyles(null, theme)[":root"]["--bottom-chrome"]).toBe("0px");
});
