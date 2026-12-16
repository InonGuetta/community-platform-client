import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { alpha } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../../layout/LanguageSwitcher";
import { BrandWaveIcon } from "../../layout/navbar/dockIcons";
import { COLORS, TYPE_ACCENT, WHITE } from "../../../theme/tokens";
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
const PHOTO = 'url("/images/entry_image.png")';
const PHOTO_FILTER = "saturate(1.45) contrast(1.12) brightness(.92)";
const SHADE = "radial-gradient(ellipse 70% 55% at 50% 50%, rgba(35, 22, 8, .55) 0%, rgba(35, 22, 8, .28) 60%, rgba(35, 22, 8, .12) 100%)";
const ON_PHOTO = "0 2px 14px rgba(0, 0, 0, .45)";
// The owner's mockup sets the brand on a block of the brand's indigo: a glow
// behind the logo, the name and the tagline, fading into the photo at its edges.
// The light palette's deep indigo in both modes, like the photo itself: the dark
// palette's hover tone is a pale one, which would wash the block out to lilac.
const INDIGO = COLORS.light.accentHover;
const GLOW = `radial-gradient(ellipse 36% 34% at 50% 52%, ${alpha(INDIGO, 0.82)} 0%, ${alpha(INDIGO, 0.64)} 45%, ${alpha(INDIGO, 0.22)} 78%, ${alpha(INDIGO, 0)} 100%)`;

// On the sign-in and sign-up pages the light is alive (the owner's request).
// The indigo block (GLOW) stays behind the name, as in the mockup, and coloured
// lights break out of it: small and dim while they rest inside it, then they
// split, grow, brighten and roam the photo, and gather back. Three part on
// every round; the fourth only on every other one (its round is twice as long,
// and it is invisible while it waits), so the light breaks into three, and
// sometimes four.
//
// The lights are saturated and brightest at the centre, in the brand's family —
// indigo, violet, a pale indigo and the transcript's cyan — and each one
// shimmers (its hue and brightness drift) as it goes. Normal blending on
// purpose: `screen` over the pale parchment washed them out to white.
//
// Each light is two boxes: the outer one travels (translate, counted in the
// light's own size, so 50% takes its centre about a third of the panel out),
// the inner one warps — stretched, squashed, turned and recoloured on a rhythm
// of its own, different for every light, so no two move in step. Under
// prefers-reduced-motion the lights are not drawn and the still block remains.
const lightOf = (color) =>
  `radial-gradient(closest-side, ${alpha(color, 0.9)} 0%, ${alpha(color, 0.66)} 30%, ${alpha(color, 0.24)} 64%, ${alpha(color, 0)} 100%)`;
const ROUND_SECONDS = 7;

const at = ([x, y], s = 0.72) => `translate(${x}%, ${y}%) scale(${s})`;
const HOME = "translate(0, 0) scale(.5)";
// [x, y] stops of each light's round: out at 28%, on at 50% and 72%, home by 90%.
const pathKeyframes = (stops) => ({
  "0%, 8%, 90%, 100%": { transform: HOME, opacity: 0.45 },
  "28%": { transform: at(stops[0]), opacity: 1 },
  "50%": { transform: at(stops[1], 0.62), opacity: 1 },
  "72%": { transform: at(stops[2]), opacity: 1 },
});
// The fourth: two rounds long, waiting unseen through the first.
const LATE_KEYFRAMES = {
  "0%, 54%, 95%, 100%": { transform: HOME, opacity: 0 },
  "64%": { transform: at([-34, -46]), opacity: 1 },
  "75%": { transform: at([50, -14], 0.62), opacity: 1 },
  "86%": { transform: at([22, 46]), opacity: 1 },
};
const WARP_KEYFRAMES = {
  "0%, 100%": { transform: "scale(1, 1) rotate(0deg)", filter: "hue-rotate(0deg) brightness(1)" },
  "25%": { transform: "scale(1.42, .66) rotate(20deg)", filter: "hue-rotate(28deg) brightness(1.3)" },
  "50%": { transform: "scale(.76, 1.34) rotate(-16deg)", filter: "hue-rotate(-22deg) brightness(.95)" },
  "75%": { transform: "scale(1.2, .8) rotate(34deg)", filter: "hue-rotate(12deg) brightness(1.2)" },
};

const LIGHTS = [
  { name: "auth-light-a", color: COLORS.light.accentAlt, keyframes: pathKeyframes([[-52, -26], [-46, 32], [-20, -38]]), warp: "3.4s" },
  { name: "auth-light-b", color: TYPE_ACCENT.text.light.alt, keyframes: pathKeyframes([[52, -20], [42, 36], [16, 42]]), warp: "4.1s", warpDelay: "-1.2s" },
  { name: "auth-light-c", color: COLORS.dark.accentAlt, keyframes: pathKeyframes([[6, 50], [36, -40], [-44, 10]]), warp: "2.9s", warpDelay: "-2s" },
  { name: "auth-light-d", color: COLORS.dark.cue, keyframes: LATE_KEYFRAMES, rounds: 2, warp: "3.7s", warpDelay: "-.6s", hidden: true },
];

const lightSx = ({ name, rounds = 1, hidden }) => ({
  position: "absolute",
  zIndex: -1,
  insetInlineStart: "14%",
  top: "18%",
  width: "72%",
  height: "68%",
  pointerEvents: "none",
  willChange: "transform, opacity",
  opacity: hidden ? 0 : 1,
  animation: `${name} ${ROUND_SECONDS * rounds}s ease-in-out infinite`,
  "@media (prefers-reduced-motion: reduce)": { display: "none" },
});
const warpSx = ({ color, warp, warpDelay = "0s" }) => ({
  width: "100%",
  height: "100%",
  background: lightOf(color),
  willChange: "transform, filter",
  animation: `auth-light-warp ${warp} ease-in-out ${warpDelay} infinite`,
});
const LIGHT_KEYFRAMES = Object.fromEntries([
  ...LIGHTS.map((l) => [`@keyframes ${l.name}`, l.keyframes]),
  ["@keyframes auth-light-warp", WARP_KEYFRAMES],
]);

/** @param {{ animated?: boolean }} props  the moving lights in place of the still glow */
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
        // warms the photo and not the text; the moving lights sit between the
        // shade and the words.
        "&::before, &::after": { content: '""', position: "absolute", inset: 0, zIndex: -2 },
        "&::before": { backgroundImage: PHOTO, backgroundSize: "cover", backgroundPosition: "center", filter: PHOTO_FILTER },
        "&::after": { background: `${GLOW}, ${SHADE}` },
        ...(animated && LIGHT_KEYFRAMES),
      }}
    >
      {animated && LIGHTS.map((light) => (
        <Box key={light.name} aria-hidden sx={lightSx(light)}>
          <Box sx={warpSx(light)} />
        </Box>
      ))}
      <BrandWaveIcon aria-hidden sx={{ fontSize: { xs: 40, md: 84 }, filter: `drop-shadow(${ON_PHOTO})` }} />
      <Typography
        component="p"
        variant="display"
        sx={{ fontSize: { xs: 34, md: 72 }, fontWeight: 800, lineHeight: 1.05, textShadow: ON_PHOTO }}
      >
        {tc("appName")}
      </Typography>
      <Typography sx={{ fontSize: { xs: 15, md: 24 }, fontWeight: 600, textShadow: ON_PHOTO }}>
        {t("brand.tagline")}
      </Typography>
      <Typography sx={{ display: { xs: "none", sm: "block" }, fontSize: { sm: 15, md: 19 }, opacity: 0.92, textShadow: ON_PHOTO }}>
        {t("brand.taglineSub")}
      </Typography>
    </Box>
  );
};

/**
 * @param {{
 *   title: string,
 *   subtitle?: string,
 *   tab?: "signIn" | "signUp",   the sign-in / sign-up switch above the title
 *   children: any,
 * }} props
 */
const AuthLayout = ({ title, subtitle, tab, children }) => (
  <Box sx={{ minHeight: "100dvh", display: "flex", flexDirection: { xs: "column", md: "row" }, bgcolor: "surface.fill2" }}>
    <Box
      component="main"
      sx={{
        flex: { md: "0 0 clamp(400px, 32vw, 480px)" },
        display: "flex",
        flexDirection: "column",
        px: { xs: 2.5, sm: 5 },
        pt: { xs: 1.5, md: 2 },
        pb: { xs: 4, md: 3 },
        bgcolor: "surface.fill2",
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

    {/* Moving only on the sign-in and sign-up pages — the two with the tabs. */}
    <BrandPanel animated={Boolean(tab)} />
  </Box>
);

export default AuthLayout;
