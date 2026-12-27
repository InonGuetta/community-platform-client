import Box from "@mui/material/Box";
import GlobalStyles from "@mui/material/GlobalStyles";
import Typography from "@mui/material/Typography";
import { alpha } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import { Outlet, useLocation } from "react-router-dom";
import LanguageSwitcher from "../../layout/LanguageSwitcher";
import { BrandWaveIcon } from "../../layout/navbar/dockIcons";
import { useDirection } from "../../../i18n/useDirection";
import { COLORS, WHITE } from "../../../theme/tokens";
import { AuthTabs } from "./AuthParts";

// Every page of the way in — sign-in, sign-up, a forgotten password, a reset,
// a verified address, unsubscribing (D-151): two halves of the screen. At the
// start the panel with the form, at the end the photo with the brand. In
// Hebrew that is the form on the right, as the owner's mockup has it; in
// English it mirrors, as every page here does. Below md the photo becomes a
// band above the form, so a phone still opens on the brand without scrolling
// past it to reach the fields.
//
// Drawn on the site's own theme since D-151 (the pre-v4 look of D-144 and its
// legacyTheme are gone), so a reader in the dark mode gets a dark panel; the
// photo is the same in both.

// The photo is a washed sepia on its own: warmed and deepened, and darkened
// most where the white words sit, so the edges keep the mockup's warm light.
const PHOTO = 'url("/images/entry_image.webp")';
const PHOTO_FILTER = "saturate(1.45) contrast(1.12) brightness(.92)";
const SHADE = "radial-gradient(ellipse 70% 55% at 50% 50%, rgba(35, 22, 8, .55) 0%, rgba(35, 22, 8, .28) 60%, rgba(35, 22, 8, .12) 100%)";
const ON_PHOTO = "0 2px 14px rgba(0, 0, 0, .45)";
// The owner's mockup sets the brand on a block of the brand's indigo: a glow
// behind the logo, the name and the tagline, fading into the photo at its edges.
// The light palette's deep indigo in both modes, like the photo itself: the dark
// palette's hover tone is a pale one, which would wash the block out to lilac.
const INDIGO = COLORS.light.accentHover;
const GLOW = `radial-gradient(ellipse 36% 34% at 50% 52%, ${alpha(INDIGO, 0.82)} 0%, ${alpha(INDIGO, 0.64)} 45%, ${alpha(INDIGO, 0.22)} 78%, ${alpha(INDIGO, 0)} 100%)`;

// On the sign-in and sign-up pages the block is alive (the owner's request): it
// stays one block, in the centre behind the name, and breathes — it stretches,
// squeezes, leans and closes back in, and its light swells and settles. It
// never breaks into separate lights (the owner tried that and turned it down).
//
// The block is three layers of white light (the owner's choice; it was the
// brand's indigo and violet) — one over the other. Each changes its shape on a rhythm
// of its own (stretched wide, then tall, then turned), and the whole block
// breathes on a third, so the outline is never the same twice; but no layer
// moves more than a few percent off the centre, so together they always read
// as one block. Three layers at .45 are about as dense as GLOW (1 − .55³ ≈ .83).
// Under prefers-reduced-motion nothing moves: the layers rest together, which
// is the still block.
// The pace of the whole block: every duration and offset is multiplied by it
// (.72 = 20% faster than the first version, then 10% more, at the owner's request).
const TEMPO = 0.72;
const layerOf = (color) =>
  `radial-gradient(closest-side, ${alpha(color, 0.45)} 0%, ${alpha(color, 0.33)} 45%, ${alpha(color, 0.11)} 78%, ${alpha(color, 0)} 100%)`;
const morph = (name, [a, b, c]) => [
  `@keyframes ${name}`,
  {
    "0%, 100%": { transform: "translate(0, 0) scale(1, 1) rotate(0deg)" },
    "25%": { transform: a },
    "50%": { transform: b },
    "75%": { transform: c },
  },
];
const LAYERS = [
  { color: WHITE, seconds: 5.2, delay: 0, keyframes: morph("auth-block-a", [
    "translate(-6%, 2%) scale(1.34, .78) rotate(12deg)",
    "translate(2%, -5%) scale(.82, 1.24) rotate(-10deg)",
    "translate(5%, 3%) scale(1.16, .9) rotate(18deg)",
  ]) },
  { color: WHITE, seconds: 6.6, delay: -2.4, keyframes: morph("auth-block-b", [
    "translate(5%, -3%) scale(.8, 1.28) rotate(-14deg)",
    "translate(-4%, 4%) scale(1.3, .82) rotate(8deg)",
    "translate(-2%, -4%) scale(1.06, 1.12) rotate(-22deg)",
  ]) },
  { color: WHITE, seconds: 4.4, delay: -1.1, keyframes: morph("auth-block-c", [
    "translate(3%, 5%) scale(1.22, .86) rotate(-6deg)",
    "translate(-5%, -2%) scale(.88, 1.18) rotate(16deg)",
    "translate(4%, -3%) scale(1.28, .8) rotate(-18deg)",
  ]) },
];
// The whole block: it opens and closes, and its light swells as it opens.
const BREATHE = [
  "@keyframes auth-block-breathe",
  {
    "0%, 100%": { transform: "scale(.92)", filter: "brightness(1) saturate(1)" },
    "50%": { transform: "scale(1.12)", filter: "brightness(1.22) saturate(1.25)" },
  },
];
const BREATHE_SECONDS = 3.6 * TEMPO;
// The logo and the words over the block change too (the owner's request):
// between a dark grey and a black — the light palette's second ink, a dark grey
// (the owner turned down the paler greys, mute and the dark palette's, as too light), and the light
// palette's ink — slowly and by degrees: one change takes three of the block's
// breaths, eased at both ends, so it is felt rather than seen to jump. Black
// or grey words on the indigo would sink into it, so they carry a soft light
// halo in place of the photo's dark shadow, strongest as they darken. (Was: a
// dark shadow turning into a halo. Tried and turned down: white to a pale
// gold, white to black in step with the breath, and a true inversion —
// mix-blend-mode: difference — which made the name lime green.)
// Under prefers-reduced-motion they stay the panel's white.
const INK_SECONDS = BREATHE_SECONDS * 3;
const INK_GREY = COLORS.light.ink2;
const INK_BLACK = COLORS.light.ink;
const HALO = `0 0 18px ${alpha(WHITE, 0.6)}, 0 0 4px ${alpha(WHITE, 0.4)}`;
// Grey words need the light behind them too: a fainter halo of the same shape.
const SOFT_HALO = `0 0 16px ${alpha(WHITE, 0.45)}, 0 0 3px ${alpha(WHITE, 0.35)}`;
const INK = [
  "@keyframes auth-block-ink",
  {
    "0%, 100%": { color: INK_GREY, textShadow: SOFT_HALO },
    "50%": { color: INK_BLACK, textShadow: HALO },
  },
];
// The logo is drawn, not written: its shadow is a filter, which is not
// inherited, so its halo keeps pace with the words' on a keyframe of its own.
const ICON_SHADOW = [
  "@keyframes auth-block-icon",
  {
    "0%, 100%": { filter: `drop-shadow(0 0 10px ${alpha(WHITE, 0.45)})` },
    "50%": { filter: `drop-shadow(0 0 12px ${alpha(WHITE, 0.6)})` },
  },
];
const inkPace = (name) => ({
  animation: `${name} ${INK_SECONDS}s ease-in-out infinite`,
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
});
const BLOCK_KEYFRAMES = Object.fromEntries([BREATHE, INK, ICON_SHADOW, ...LAYERS.map((l) => l.keyframes)]);
const BLOCK_SX = {
  position: "absolute",
  zIndex: -1,
  insetInlineStart: "14%",
  top: "18%",
  width: "72%",
  height: "68%",
  pointerEvents: "none",
  willChange: "transform, filter",
  animation: `auth-block-breathe ${BREATHE_SECONDS}s ease-in-out infinite`,
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
};
const layerSx = ({ color, seconds, delay, keyframes: [name] }) => ({
  position: "absolute",
  inset: 0,
  background: layerOf(color),
  willChange: "transform",
  animation: `${name.replace("@keyframes ", "")} ${seconds * TEMPO}s ease-in-out ${delay * TEMPO}s infinite`,
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
});

/** @param {{ animated?: boolean }} props  the living block in place of the still glow */
const BrandPanel = ({ animated = false }) => {
  const { t } = useTranslation("auth");
  const { t: tc } = useTranslation("common");
  return (
    <Box
      sx={{
        flex: 1,
        minHeight: { xs: 190, md: "auto" },
        order: { xs: -1, md: 0 },
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: { xs: 0.5, md: 1 },
        px: 3,
        py: { xs: 3, md: 6 },
        textAlign: "center",
        color: WHITE,
        position: "relative",
        overflow: "hidden",
        isolation: "isolate",
        // The photo and its shade are layers under the words, so the filter
        // warms the photo and not the text; the living block sits between the
        // shade and the words.
        "&::before, &::after": { content: '""', position: "absolute", inset: 0, zIndex: -2 },
        // The photo's zoom is the window's, never the panel's (the owner's
        // request): it covers a box as wide as the window, centred on the
        // panel — a negative inline margin of half the difference on each side
        // — and the panel shows the middle of it. So a wider or narrower form
        // beside it, or a taller page, cannot rescale it: every page of the way
        // in shows the photo at exactly the size sign-in does.
        "&::before": {
          marginInline: "calc((100% - 100vw) / 2)",
          backgroundImage: PHOTO,
          backgroundSize: "cover",
          backgroundPosition: "center",
          filter: PHOTO_FILTER,
        },
        "&::after": { background: animated ? SHADE : `${GLOW}, ${SHADE}` },
        // The words' colour and shadow are set here and inherited, so one
        // keyframe moves all three lines (and the logo's colour) at once.
        textShadow: ON_PHOTO,
        ...(animated && { ...BLOCK_KEYFRAMES, ...inkPace("auth-block-ink") }),
      }}
    >
      {animated && (
        <Box aria-hidden sx={BLOCK_SX}>
          {LAYERS.map((layer) => <Box key={layer.keyframes[0]} sx={layerSx(layer)} />)}
        </Box>
      )}
      <BrandWaveIcon
        aria-hidden
        sx={{ fontSize: { xs: 40, md: 84 }, filter: `drop-shadow(${ON_PHOTO})`, ...(animated && inkPace("auth-block-icon")) }}
      />
      <Typography
        component="p"
        variant="display"
        sx={{ fontSize: { xs: 34, md: 72 }, fontWeight: 800, lineHeight: 1.05 }}
      >
        {tc("appName")}
      </Typography>
      <Typography sx={{ fontSize: { xs: 15, md: 24 }, fontWeight: 600 }}>
        {t("brand.tagline")}
      </Typography>
      <Typography sx={{ display: { xs: "none", sm: "block" }, fontSize: { sm: 15, md: 19 }, opacity: 0.92 }}>
        {t("brand.taglineSub")}
      </Typography>
    </Box>
  );
};

// The pages whose block is alive (the owner's request); the others keep it still.
const LIVING_PATHS = new Set(["/sign-in", "/sign-up", "/forgot-password"]);

/**
 * The frame every page of the way in shares — a layout route in App.jsx. It
 * holds the photo, so going from sign-in to sign-up to a forgotten password
 * changes only the form beside it: the photo is not drawn again and its
 * block does not start its breath over (the owner's request; each page used to
 * draw the photo itself, and every move between them began it afresh).
 */
export const AuthShell = () => {
  const { pathname } = useLocation();
  return (
    // Beside each other (md up) the frame is exactly the window's height and
    // never scrolls; a long form scrolls inside its own panel. So the photo is
    // always the window's height, and no scrollbar comes and goes to narrow it
    // — sign-up's longer form used to stretch the page and zoom the photo in.
    // Stacked (a phone) the page scrolls as before: the photo is a band of a
    // fixed height there.
    <Box
      sx={{
        minHeight: "100dvh",
        height: { md: "100dvh" },
        overflow: { md: "hidden" },
        display: "flex",
        flexDirection: { xs: "column", md: "row" },
        bgcolor: "surface.fill2",
      }}
    >
      {/* The site keeps room for the page's scrollbar at the window's edge
          (theme.js). Beside the photo the page never scrolls, so that room
          would only hold the form's own scrollbar off the edge. */}
      <GlobalStyles styles={(theme) => ({ [theme.breakpoints.up("md")]: { html: { scrollbarGutter: "auto" } } })} />
      <Outlet />
      <BrandPanel animated={LIVING_PATHS.has(pathname)} />
    </Box>
  );
};

// The form panel comes in softly when its page opens — the frame and the photo
// stay put, so this is the only thing that moves on a change of page.
const PANEL_IN = {
  "@keyframes auth-panel-in": {
    from: { opacity: 0, transform: "translateY(8px)" },
    to: { opacity: 1, transform: "none" },
  },
  animation: "auth-panel-in .35s cubic-bezier(.22, 1, .36, 1) both",
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
};

/**
 * The form panel of one page of the way in; AuthShell draws the photo beside it.
 * @param {{
 *   title: string,
 *   subtitle?: string,
 *   tab?: "signIn" | "signUp",   the sign-in / sign-up switch above the title
 *   children: any,
 * }} props
 */
const AuthLayout = ({ title, subtitle, tab, children }) => {
  const { direction, rtl } = useDirection();
  return (
    <Box
      component="main"
      sx={{
        flex: { md: "0 0 clamp(400px, 32vw, 480px)" },
        // The frame does not scroll beside the photo; the form does, here. A
        // browser draws the scrollbar at the END of the line, which is the
        // photo's side; the owner wants it at the window's edge, so the box that
        // scrolls runs the other way and its content is turned back below.
        overflowY: { md: "auto" },
        direction: rtl ? "ltr" : "rtl",
        display: "flex",
        flexDirection: "column",
        bgcolor: "surface.fill2",
        ...PANEL_IN,
      }}
    >
      <Box
        sx={{
          direction,
          flex: "1 0 auto",
          display: "flex",
          flexDirection: "column",
          px: { xs: 2.5, sm: 5 },
          pt: { xs: 1.5, md: 2 },
          pb: { xs: 4, md: 3 },
        }}
      >
        {/* The language, before anyone has signed in — at the panel's top end. */}
        <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
          <LanguageSwitcher color="text.secondary" />
        </Box>

        <Box sx={{ width: "100%", maxWidth: 400, mx: "auto", my: { md: "auto" }, display: "flex", flexDirection: "column" }}>
          {tab && <AuthTabs current={tab} />}
          <Box sx={{ textAlign: "center", mt: tab ? { xs: 3, md: 5 } : 1, mb: { xs: 3, md: 4 } }}>
            <Typography component="h1" sx={{ fontSize: { xs: 22, md: 26 }, fontWeight: 800, color: "text.primary" }}>
              {title}
            </Typography>
            {subtitle && (
              <Typography sx={{ mt: 1, fontSize: 14, color: "text.secondary" }}>
                {subtitle}
              </Typography>
            )}
          </Box>
          {children}
        </Box>
      </Box>
    </Box>
  );
};

export default AuthLayout;
