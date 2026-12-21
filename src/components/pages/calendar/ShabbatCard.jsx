import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import SectionCard from "../../features/SectionCard/SectionCard";
import { longDateLabel } from "../../../utilities/calendar";
import { addDays } from "../../../utilities/hebrewCalendar";
import { candleMinutes, formatZman } from "../../../utilities/zmanim";
import { parashaLabel } from "./calendarText";

const Time = ({ label, time, date, note, city }) => (
  <Box component="li" sx={{ minWidth: 0 }}>
    <Typography sx={{ fontSize: 15, fontWeight: 600, color: "text.secondary" }}>{label}</Typography>
    <Typography variant="display" component="p" sx={{ fontSize: { xs: 32, md: 44 }, my: 0.5 }}>{formatZman(time.at, time.roundUp, city)}</Typography>
    <Typography sx={{ fontSize: 14 }}>{date}</Typography>
    <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{note}</Typography>
  </Box>
);

// This week's Shabbat: in, out, and out by Rabbenu Tam. When a holiday touches
// it, the whole stretch of holy days (shabbatOf), and the card says so. The
// notes say how each time is reckoned under the chosen method.
const ShabbatCard = ({ shabbat, city, method }) => {
  "use no memo"; // dates are worded by Intl in i18next's language while rendering: compiled, they would keep the old one
  const { t } = useTranslation("calendar");
  const alone = shabbat.eve === addDays(shabbat.shabbat, -1) && shabbat.last === shabbat.shabbat;
  const context = alone ? undefined : "holiday";

  return (
    <SectionCard title={[t("shabbat.title", { context }), parashaLabel(t, shabbat.parasha)].filter(Boolean).join(" · ")}>
      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" }, gap: { xs: 2, sm: 3 } }}>
        <Time
          label={t("shabbat.begins", { context })}
          time={shabbat.begins}
          date={longDateLabel(shabbat.eve)}
          city={city}
          note={t("shabbat.beginsNote", { minutes: candleMinutes(city, method) })}
        />
        <Time label={t("shabbat.ends", { context })} time={shabbat.ends} date={longDateLabel(shabbat.last)} city={city} note={t("shabbat.endsNote", { context: method })} />
        <Time
          label={t("shabbat.endsRabbenuTam", { context })}
          time={shabbat.endsRabbenuTam}
          date={longDateLabel(shabbat.last)}
          city={city}
          note={t("shabbat.endsRabbenuTamNote", { context: method })}
        />
      </Box>
    </SectionCard>
  );
};

export default ShabbatCard;
