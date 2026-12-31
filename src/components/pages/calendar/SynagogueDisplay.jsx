import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import GlobalStyles from "@mui/material/GlobalStyles";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTranslation } from "react-i18next";
import { longDateLabel } from "../../../utilities/calendar";
import { hebrewDateLabel } from "../../../utilities/hebrewCalendar";
import { formatZman, isAbroad } from "../../../utilities/zmanim";
import { FONT_SYNAGOGUE, FONT_SYNAGOGUE_TITLE, RADIUS } from "../../../theme/tokens";
import { zmanNote } from "./calendarText";
import { useOverflows } from "./useOverflows";
import { useWallTimes } from "./useWallTimes";

// Large enough for two columns to be read from across a room; by its height too,
// since a small wall screen is wide but low.
const LARGE = "(min-width: 1000px) and (min-height: 600px)";
// The type grows with the screen on both: on a small one, never under a
// phone's size.
const sizesFor = (large) => (small, wide) => (large ? `min(${wide}vh, ${wide * 0.6}vw)` : `max(${small}px, ${small / 5}vmin)`);
const TEXT = { fontFamily: FONT_SYNAGOGUE };
const TITLE = { fontFamily: FONT_SYNAGOGUE_TITLE, fontWeight: 700 };
const LIST = { listStyle: "none", m: 0, p: 0 };
const SECONDS_A_ROW = 3;

// In the minute before a time comes its name blinks, and its hour stays still
// to be read. Where the system asks for less motion it is coloured instead.
const BLINK = {
  animation: "zman-blink 1.2s ease-in-out infinite",
  "@keyframes zman-blink": { "50%": { opacity: 0.08 } },
  "@media (prefers-reduced-motion: reduce)": { animation: "none", color: "error.main" },
};

const Clock = ({ z, city, sx }) => (
  <Typography component="span" sx={{ ...TEXT, fontWeight: 700, lineHeight: 1, fontVariantNumeric: "tabular-nums", flexShrink: 0, ...sx }}>
    {formatZman(z.at, z.roundUp, city)}
  </Typography>
);

const Row = ({ z, note, city, large, rolling }) => {
  const size = sizesFor(large);
  // A list that rolls has all the height it wants, so its type is larger.
  const [name, how, hour] = rolling ? [5.6, 2.8, 8.5] : [3.5, 1.8, 5.4];
  const { t } = useTranslation("calendar");
  return (
    <Box
      component="li"
      sx={{
        display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2,
        px: large ? "1.2vw" : 1.5, py: large ? (rolling ? "1.2vh" : 0) : 1, minHeight: 0,
        borderRadius: `${RADIUS.cover}px`, border: 1, borderColor: "divider", bgcolor: "background.paper",
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ ...TEXT, fontSize: size(21, name), fontWeight: 700, lineHeight: 1.15 }}>{t(`zmanim.names.${z.id}`)}</Typography>
        {note && <Typography sx={{ ...TEXT, fontSize: size(15, how), fontWeight: 500, color: "text.secondary", lineHeight: 1.2 }}>{note}</Typography>}
      </Box>
      <Clock z={z} city={city} sx={{ fontSize: size(28, hour) }} />
    </Box>
  );
};

// The regular display on a large screen: two columns that share the height left, so nothing scrolls.
const Board = ({ label, count, children }) => (
  <Box
    component="ul"
    aria-label={label}
    sx={{
      ...LIST, flex: 1, minHeight: 0, display: "grid", columnGap: "3vw", rowGap: "0.8vh", gridAutoFlow: "column",
      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
      gridTemplateRows: `repeat(${Math.ceil(count / 2)}, minmax(0, 1fr))`,
    }}
  >
    {children}
  </Box>
);

// The rolling display, and a small screen's only one: always one column. When it
// is taller than the room it has it rolls up by itself, round and round: the
// list is drawn twice, one under the other, and moves by exactly one of them, so
// the end runs into the beginning. When it all fits it is spread over the height
// and stands still. A finger or a mouse button held on it stops it. Where the
// system asks for less motion it is an ordinary list, scrolled by hand.
const Ticker = ({ label, count, children }) => {
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const { frame, content, overflows } = useOverflows();
  const rolls = overflows && !still;
  const list = {
    ...LIST, boxSizing: "border-box", minHeight: "100cqh", pb: 1,
    display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 1,
  };
  return (
    <Box ref={frame} sx={{ flex: 1, minHeight: 0, containerType: "size", overflowY: still ? "auto" : "hidden" }}>
      <Box
        sx={!rolls ? undefined : {
          userSelect: "none",
          animation: `zmanim-roll ${count * SECONDS_A_ROW}s linear infinite`,
          "@keyframes zmanim-roll": { to: { transform: "translateY(-50%)" } },
          "&:active": { animationPlayState: "paused" },
        }}
      >
        <Box ref={content} component="ul" aria-label={label} sx={list}>{children}</Box>
        {rolls && <Box component="ul" aria-hidden sx={list}>{children}</Box>}
      </Box>
    </Box>
  );
};

const Wall = ({ city, method, rolling, onClose }) => {
  "use no memo"; // dates are worded by Intl in i18next's language while rendering: compiled, they would keep the old one
  const { t } = useTranslation("calendar");
  const large = useMediaQuery(LARGE);
  const size = sizesFor(large);
  const { iso, zmanim, next, isTomorrow, soon } = useWallTimes(city, method);
  const reckoning = { method, abroad: isAbroad(city) };
  const rest = isTomorrow ? zmanim : zmanim.filter((z) => z.id !== next.id);
  const nextNote = zmanNote(t, next, reckoning);
  const List = large && !rolling ? Board : Ticker;

  return (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column", gap: large ? "1.8vh" : 1.5, p: large ? "2.4vh 3vw" : 2, bgcolor: "background.default" }}>
      <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 2 }}>
        <Box>
          <Typography id="synagogue-display-title" component="h2" sx={{ ...TITLE, fontSize: size(25, 5.6), lineHeight: 1.15 }}>
            {t("zmanim.title")} · {hebrewDateLabel(iso)}
          </Typography>
          <Typography sx={{ ...TEXT, fontSize: size(16, 2.6), fontWeight: 500, color: "text.secondary", lineHeight: 1.25 }}>
            {longDateLabel(iso)} · {t(`cities.${city.id}`)}
          </Typography>
        </Box>
        <Button variant="outlined" startIcon={<CloseRoundedIcon />} onClick={onClose} sx={{ flexShrink: 0 }}>{t("zmanim.exitDisplay")}</Button>
      </Box>

      {/* The nearest time, above the others and apart from them. */}
      <Box sx={{ borderBottom: 3, borderColor: "primary.main", pb: large ? "1.8vh" : 1.5 }}>
        <Box
          aria-current="time"
          sx={{
            display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2,
            px: large ? "1.2vw" : 1.5, py: large ? "0.8vh" : 1,
            borderRadius: `${RADIUS.cover}px`, border: 1, borderColor: "primary.main", bgcolor: "surface.accentSoft",
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ ...TEXT, fontSize: size(16, 2.4), fontWeight: 700, color: "primary.main", lineHeight: 1.2 }}>
              {t("zmanim.nearest", { context: isTomorrow ? "tomorrow" : undefined })}
            </Typography>
            <Typography component="h3" data-soon={soon || undefined} sx={{ ...TITLE, fontSize: size(26, 6), lineHeight: 1.15, ...(soon && BLINK) }}>
              {t(`zmanim.names.${next.id}`)}
            </Typography>
            {nextNote && <Typography sx={{ ...TEXT, fontSize: size(15, 2), fontWeight: 500, color: "text.secondary", lineHeight: 1.2 }}>{nextNote}</Typography>}
          </Box>
          <Clock z={next} city={city} sx={{ fontSize: size(44, 11) }} />
        </Box>
      </Box>

      <List label={t("zmanim.title")} count={rest.length}>
        {rest.map((z) => <Row key={z.id} z={z} note={zmanNote(t, z, reckoning)} city={city} large={large} rolling={rolling} />)}
      </List>
    </Box>
  );
};

// Today's times alone, over the whole screen, to be read from across a room.
const SynagogueDisplay = ({ open, onClose, city, method, rolling }) => (
  <Dialog fullScreen open={open} onClose={onClose} slotProps={{ paper: { sx: { borderRadius: 0 } } }} aria-labelledby="synagogue-display-title">
    {/* The room the page keeps for its scrollbar would show as a strip at the side. */}
    <GlobalStyles styles={{ html: { scrollbarGutter: "auto" } }} />
    <Wall city={city} method={method} rolling={rolling} onClose={onClose} />
  </Dialog>
);

export default SynagogueDisplay;
