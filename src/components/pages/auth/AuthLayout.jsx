import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { alpha } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../../layout/LanguageSwitcher";
import { BrandWaveIcon } from "../../layout/navbar/dockIcons";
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

// On the sign-in and sign-up pages the glow moves (the owner's request): it is
// two lights, one over the other at rest — together as dense as GLOW, since two
// layers at .58 make .82 — that split, drift to the two sides, roam up and down
// the photo, and come back together behind the name. Each light fills the box
// GLOW's ellipse spans; a translate counts in the light's own size, so 48% takes
// its centre about a third of the panel out. The second mirrors the first.
// Under prefers-reduced-motion they stay together, which is the still glow.
const LIGHT = `radial-gradient(closest-side, ${alpha(INDIGO, 0.58)} 0%, ${alpha(INDIGO, 0.45)} 45%, ${alpha(INDIGO, 0.15)} 78%, ${alpha(INDIGO, 0)} 100%)`;
const DRIFT_SECONDS = 16;
const driftKeyframes = (x) => ({
  "0%, 100%": { transform: "translate(0, 0) scale(1)" },
  "25%": { transform: `translate(${-48 * x}%, ${-6 * x}%) scale(.82)` },
  "45%": { transform: `translate(${-40 * x}%, ${-38 * x}%) scale(.78)` },
  "65%": { transform: `translate(${-30 * x}%, ${34 * x}%) scale(.82)` },
  "85%": { transform: "translate(0, 0) scale(1)" },
});
const lightSx = (name) => ({
  position: "absolute",
  zIndex: -1,
  insetInlineStart: "14%",
  top: "18%",
  width: "72%",
  height: "68%",
  background: LIGHT,
  pointerEvents: "none",
  willChange: "transform",
  animation: `${name} ${DRIFT_SECONDS}s ease-in-out infinite`,
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
});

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
        "&::after": { background: animated ? SHADE : `${GLOW}, ${SHADE}` },
        "@keyframes auth-light-a": driftKeyframes(1),
        "@keyframes auth-light-b": driftKeyframes(-1),
      }}
    >
      {animated && <Box aria-hidden sx={lightSx("auth-light-a")} />}
      {animated && <Box aria-hidden sx={lightSx("auth-light-b")} />}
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
