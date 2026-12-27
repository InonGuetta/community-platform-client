import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import { hebrewDateLabel } from "../../../utilities/hebrewCalendar";
import { RADIUS } from "../../../theme/tokens";
import { readingLabel } from "./studyText";

// What the daily programs learn on the chosen day (utilities/dailyStudy.js):
// Daf Yomi, Mishnah, halacha, Rambam, Chumash, Tehillim and more. It has no card
// of its own: it is the lower part of the month's (MonthBoard), under an
// ornamental line.
const OrnamentLine = () => (
  <Box aria-hidden sx={{ display: "flex", alignItems: "center", gap: 1.25, my: { xs: 3, sm: 4 } }}>
    <Box sx={{ flex: 1, height: "1px", bgcolor: "divider" }} />
    {[6, 10, 6].map((size, i) => (
      <Box key={i} sx={{ width: size, height: size, flexShrink: 0, transform: "rotate(45deg)", borderRadius: "2px", bgcolor: "primary.main", opacity: size === 10 ? 1 : 0.4 }} />
    ))}
    <Box sx={{ flex: 1, height: "1px", bgcolor: "divider" }} />
  </Box>
);

const DailyStudySection = ({ iso, study }) => {
  "use no memo"; // dates and numbers are worded in i18next's language while rendering: compiled, they would keep the old one
  const { t } = useTranslation("study");
  const { t: tCalendar } = useTranslation("calendar");

  return (
    <Box sx={{ px: 1, pb: 1 }}>
      <OrnamentLine />
      <Typography variant="display" component="h2" sx={{ display: "block", fontSize: { xs: 24, md: 28 } }}>{t("title")}</Typography>
      <Typography sx={{ mt: 1, mb: 2, color: "text.secondary", fontWeight: 500 }}>{hebrewDateLabel(iso)}</Typography>
      <Box
        component="ul"
        aria-label={t("title")}
        sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 200px), 1fr))", gap: 1.5 }}
      >
        {study.map(({ id, reading }) => (
          <Box component="li" key={id} sx={{ minWidth: 0, px: 1.75, py: 1.5, border: 1, borderColor: "divider", borderRadius: `${RADIUS.cover}px` }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600, color: "text.secondary" }}>{t(`programs.${id}`)}</Typography>
            <Typography sx={{ fontSize: 17, fontWeight: 700, lineHeight: 1.35, my: 0.25 }}>{readingLabel(t, tCalendar, reading)}</Typography>
            <Typography sx={{ fontSize: 13, color: "text.secondary", lineHeight: 1.3 }}>{t(`notes.${id}`)}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

export default DailyStudySection;
