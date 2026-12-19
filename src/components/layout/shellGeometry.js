// The shell's measurements, in px — the one place a page reads them from.
//
// HEADER_HEIGHT is the sticky header (component 1 of design/REDESIGN_V4.md).
// A page that fills the screen below it writes `calc(100vh - ${HEADER_HEIGHT}px)`
// (viewportBelowHeader); a sticky toolbar sits at `top: HEADER_HEIGHT`. It was
// 64 and written out by hand in ten pages (D-35); 48 in Redesign v4, 60 when
// the owner asked for a wider bar, and 72 — a fifth larger — after that.
export const HEADER_HEIGHT = 72;

// The room the floating dock needs at the bottom of a page (part B, "Layout":
// bottom padding 160). PageContainer pads by it; anything else that floats at
// the bottom of the screen sits above DOCK_OFFSET (D-47).
export const DOCK_CLEARANCE = 160;

// The dock's own height plus its gap from the screen's edge, rounded up — how
// far above the bottom a toast or a floating input has to start to clear it.
export const DOCK_OFFSET = { xs: 96, md: 112 };

// The phone's own bottom inset (a home indicator), added to everything that
// stands on the foot of the screen.
export const SAFE_BOTTOM = "env(safe-area-inset-bottom, 0px)";

// The lesson page's small player (D-149) comes up from the foot of the screen
// with the scroll, a pixel at a time, so where it stands cannot be a number in
// a render: usePageMiniPlayer writes it to these variables on <html>, and they
// are absent while it is not there.
//   shown  how much of it is above the screen's edge, 0 to 1
//   row    how much of the bar's row is — what the dock and a toast stand on
//   room   what the page's bottom padding grows by while it may come up
export const PAGE_PLAYER_VARS = { shown: "--page-player", row: "--page-player-row", room: "--page-player-room" };
export const PAGE_PLAYER_ROW = `var(${PAGE_PLAYER_VARS.row}, 0px)`;
export const PAGE_PLAYER_ROOM = `var(${PAGE_PLAYER_VARS.room}, 0px)`;

// The page-wide CSS for the foot of the screen (QA 2026-11-29 §10): the dock
// floats over the page, so whatever the browser scrolls into view by itself —
// the field Tab moves to, an anchor, scrollIntoView — must stop above it, and
// below the sticky header. `--bottom-chrome` is the dock and the bottom player
// together, for any style that needs to clear them. `offset` is bottomChromeFor's
// dockOffset, or null where no dock is shown.
export const bottomChromeStyles = (offset, theme) => {
  const at = (px) => `calc(${px}px + ${PAGE_PLAYER_ROW} + ${SAFE_BOTTOM})`;
  return {
    ":root": { "--bottom-chrome": offset ? at(offset.xs) : "0px" },
    [theme.breakpoints.up("md")]: { ":root": { "--bottom-chrome": offset ? at(offset.md) : "0px" } },
    html: { scrollPaddingTop: `${HEADER_HEIGHT + 8}px`, scrollPaddingBottom: "var(--bottom-chrome)" },
  };
};

export const viewportBelowHeader = `calc(100vh - ${HEADER_HEIGHT}px)`;

// The dock's gap from the screen's edge (Dock's own `bottom`).
export const DOCK_GAP = { xs: 12, md: 18 };

// The bottom player (D-145): one row along the foot of the screen, and the
// docked video window that stands on it from md up (below md the picture plays
// inside the row, in the cover's place).
export const NOW_PLAYING_HEIGHT = { xs: 64, md: 72 };
export const NOW_PLAYING_VIDEO = { xs: { width: 80, height: 45 }, md: { width: 320, height: 180 } };

const ZERO = { xs: 0, md: 0 };

// What the foot of the screen holds, and so where everything that floats there
// goes: the dock stands on the bar, a toast and a floating input clear both,
// and a page's bottom padding grows by the bar — and, beside a docked video,
// by as much of the window as the dock's room does not already cover.
// `type` is the media type in the bar, or null when it is closed.
export const bottomChromeFor = (type) => {
  const bar = type ? NOW_PLAYING_HEIGHT : ZERO;
  const videoRoom = type === "video" ? Math.max(0, NOW_PLAYING_VIDEO.md.height + 24 - DOCK_CLEARANCE) : 0;
  return {
    barOpen: Boolean(type),
    dockBottom: { xs: DOCK_GAP.xs + bar.xs, md: DOCK_GAP.md + bar.md },
    dockOffset: { xs: DOCK_OFFSET.xs + bar.xs, md: DOCK_OFFSET.md + bar.md },
    clearance: { xs: DOCK_CLEARANCE + bar.xs, md: DOCK_CLEARANCE + bar.md + videoRoom },
  };
};
