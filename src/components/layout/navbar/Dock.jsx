import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";
import { DOCK, MOTION } from "../../../theme/tokens";
import { DOCK_ITEMS, isActive } from "../navConfig";
import { useDockVisibility } from "./useDockVisibility";
import { DOCK_GAP, PAGE_PLAYER_ROW, SAFE_BOTTOM } from "../shellGeometry";

// The dock (design/REDESIGN_V4.md, component 4): a floating glass bar at the
// bottom centre with the three places a reader goes most — the archive,
// "שאל את הארכיון", and their courses. On a desktop an icon grows under the
// pointer (or the keyboard's focus) and shows its name in a dark tip; on a
// phone the icons are smaller, each with its short name under it, and nothing
// grows. A dot marks the page you are on — and none on the course management
// page (decision 4), which isActive leaves unlit.
//
// App decides WHERE it is shown (signed in; not the sign-in pages, a guest's
// lesson or a live session — D-24). PageContainer's bottom padding is the room
// it needs. `bottom` is App's too: while the bottom player is open the dock
// stands on it (D-145), and slides there.

// Wholly under the screen's edge, from wherever it stands: its own height, what
// is below it, and 14 for its shadow. Short of that it stayed behind the bottom
// player, and its colours showed through the bar's glass.
const away = (below) => `translateY(calc(100% + ${below + 14}px + ${PAGE_PLAYER_ROW} + ${SAFE_BOTTOM}))`;

const Dock = ({ bottom = DOCK_GAP }) => {
  const { t } = useTranslation("nav");
  const { pathname } = useLocation();
  const visible = useDockVisibility(pathname);
  return (
    <Box
      component="nav"
      aria-label={t("dock.label")}
      sx={(theme) => {
        const mode = theme.palette.mode;
        return {
          position: "fixed",
          // Above a phone's home indicator too.
          bottom: { xs: `calc(${bottom.xs}px + ${SAFE_BOTTOM})`, md: `calc(${bottom.md}px + ${SAFE_BOTTOM})` },
          // Centred with logical insets: the dock is as wide as its icons and
          // sits between equal margins on both sides.
          insetInline: 0,
          marginInline: "auto",
          width: "max-content",
          zIndex: theme.zIndex.speedDial,
          display: "flex",
          alignItems: "flex-end",
          gap: { xs: 1, md: 1.5 },
          paddingBlock: { xs: "8px", md: "10px" },
          paddingInline: { xs: `${DOCK.paddingInline.xs}px`, md: `${DOCK.paddingInline.md}px` },
          borderRadius: { xs: "24px", md: "26px" },
          background: DOCK.glass[mode],
          backdropFilter: "blur(28px) saturate(180%)",
          WebkitBackdropFilter: "blur(28px) saturate(180%)",
          border: `1px solid ${DOCK.edge[mode]}`,
          boxShadow: `${DOCK.shadow}, ${DOCK.highlight[mode]}`,
          // UI_UX_FIXES 2.2: slides down out of the way while scrolling down.
          // It stays up while focus is inside it, so a keyboard user's Tab
          // never lands on something that is off the screen.
          transform: visible ? "none" : { xs: away(bottom.xs), md: away(bottom.md) },
          transition: "transform .25s ease, bottom .25s ease",
          // On the lesson page it stands on the small player as that comes up
          // (D-149). `translate`, apart from the transform above, so it follows
          // the scroll exactly instead of trailing it by the transition.
          translate: `0 calc(-1 * ${PAGE_PLAYER_ROW})`,
          "&:focus-within": { transform: "none" },
          "@media (prefers-reduced-motion: reduce)": { transition: "none" },
        };
      }}
    >
      {DOCK_ITEMS.map((item) => {
        const active = isActive(item, pathname);
        const { Icon } = item;
        return (
          <Box
            key={item.id}
            component={Link}
            to={item.to}
            aria-label={t(item.labelKey)}
            aria-current={active ? "page" : undefined}
            sx={(theme) => ({
              position: "relative",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textDecoration: "none",
              transition: `transform ${MOTION.dock}`,
              transformOrigin: "bottom center",
              outline: "none",
              borderRadius: "14px",
              [theme.breakpoints.up("md")]: {
                // Half the lift it had (1.28 and 6px): it rose too far.
                "&:hover, &:focus-visible": { transform: "scale(1.14) translateY(-3px)" },
                "&:hover .dock-tip, &:focus-visible .dock-tip": { opacity: 1 },
              },
              "&:active": { transform: "scale(1.1)" },
              "&:focus-visible .dock-icon": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "3px" },
            })}
          >
            <Box
              component="span"
              className="dock-tip"
              aria-hidden
              sx={{
                display: { xs: "none", md: "block" },
                position: "absolute",
                bottom: "calc(100% + 12px)",
                bgcolor: DOCK.tip,
                color: "common.white",
                fontSize: 12,
                fontWeight: 600,
                padding: "5px 11px",
                borderRadius: "8px",
                whiteSpace: "nowrap",
                opacity: 0,
                pointerEvents: "none",
                transition: "opacity .15s",
                backdropFilter: "blur(10px)",
              }}
            >
              {t(item.labelKey)}
            </Box>
            <Box
              component="span"
              className="dock-icon"
              sx={{
                width: { xs: 50, md: 54 },
                height: { xs: 50, md: 54 },
                borderRadius: "14px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "common.white",
                background: item.gradient,
                boxShadow: DOCK.iconShadow,
              }}
            >
              <Icon sx={{ fontSize: 26 }} />
            </Box>
            <Box
              component="span"
              aria-hidden
              sx={{ display: { xs: "block", md: "none" }, fontSize: 10, fontWeight: 600, color: "text.primary", mt: "3px", whiteSpace: "nowrap" }}
            >
              {t(item.shortKey)}
            </Box>
            <Box
              component="span"
              aria-hidden
              data-active={active || undefined}
              sx={(theme) => ({
                width: 4,
                height: 4,
                borderRadius: "50%",
                mt: "5px",
                bgcolor: DOCK.dot[theme.palette.mode],
                opacity: active ? 1 : 0,
              })}
            />
          </Box>
        );
      })}
    </Box>
  );
};

export default Dock;
