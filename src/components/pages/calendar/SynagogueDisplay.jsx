import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import GlobalStyles from "@mui/material/GlobalStyles";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import { longDateLabel } from "../../../utilities/calendar";
import { hebrewDateLabel } from "../../../utilities/hebrewCalendar";
import { formatZman } from "../../../utilities/zmanim";
import { RADIUS } from "../../../theme/tokens";
import { zmanNote } from "./calendarText";

// Today's times alone, over the whole screen, to be read from across a room. On
// a wide screen they stand in two columns that share its height, so nothing
// scrolls and the type grows with the screen; on a phone they are one list.
const SynagogueDisplay = ({ open, onClose, day, city }) => {
  "use no memo"; // dates are worded by Intl in i18next's language while rendering: compiled, they would keep the old one
  const { t } = useTranslation("calendar");
  const size = (phone, wide) => ({ xs: phone, md: `min(${wide}vh, ${wide * 0.6}vw)` });

  return (
    <Dialog fullScreen open={open} onClose={onClose} slotProps={{ paper: { sx: { borderRadius: 0 } } }} aria-labelledby="synagogue-display-title">
      {/* The room the page keeps for its scrollbar would show as a strip at the side. */}
      <GlobalStyles styles={{ html: { scrollbarGutter: "auto" } }} />
      <Box sx={{ minHeight: "100%", height: { md: "100%" }, display: "flex", flexDirection: "column", gap: { xs: 2, md: "2vh" }, p: { xs: 2, md: "3vh 3vw" }, bgcolor: "background.default" }}>
        <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 2 }}>
          <Box>
            <Typography id="synagogue-display-title" variant="display" component="h2" sx={{ display: "block", fontSize: size(28, 6), lineHeight: 1.15 }}>
              {t("zmanim.title")} · {hebrewDateLabel(day.iso)}
            </Typography>
            <Typography sx={{ fontSize: size(15, 2.6), color: "text.secondary", mt: 0.5 }}>
              {longDateLabel(day.iso)} · {t(`cities.${city.id}`)}
            </Typography>
          </Box>
          <Button variant="outlined" startIcon={<CloseRoundedIcon />} onClick={onClose} sx={{ flexShrink: 0 }}>{t("zmanim.exitDisplay")}</Button>
        </Box>
        <Box
          component="ul"
          aria-label={t("zmanim.title")}
          sx={{
            listStyle: "none", m: 0, p: 0, flex: 1, minHeight: 0,
            display: "grid",
            columnGap: "3vw",
            rowGap: { xs: 0.5, md: "0.8vh" },
            gridAutoFlow: { md: "column" },
            gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" },
            gridTemplateRows: { md: `repeat(${Math.ceil(day.zmanim.length / 2)}, minmax(0, 1fr))` },
          }}
        >
          {day.zmanim.map((z) => {
            const next = z.id === day.nextId;
            const note = zmanNote(t, z, day);
            return (
              <Box
                component="li"
                key={z.id}
                aria-current={next ? "time" : undefined}
                sx={{
                  display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2,
                  px: { xs: 1.5, md: "1.2vw" }, py: { xs: 1, md: 0 },
                  borderRadius: `${RADIUS.cover}px`,
                  border: 1,
                  borderColor: next ? "primary.main" : "divider",
                  bgcolor: next ? "surface.accentSoft" : "background.paper",
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontSize: size(18, 3.4), fontWeight: 700, lineHeight: 1.2 }}>{t(`zmanim.names.${z.id}`)}</Typography>
                  {note && <Typography sx={{ fontSize: size(13, 1.7), color: "text.secondary", lineHeight: 1.25 }}>{note}</Typography>}
                </Box>
                <Typography component="span" sx={{ fontSize: size(24, 5.4), fontWeight: 800, lineHeight: 1, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>
                  {formatZman(z.at, z.roundUp, city)}
                </Typography>
              </Box>
            );
          })}
        </Box>
      </Box>
    </Dialog>
  );
};

export default SynagogueDisplay;
