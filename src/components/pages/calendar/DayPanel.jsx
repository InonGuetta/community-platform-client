import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import SectionCard from "../../features/SectionCard/SectionCard";
import StatusBadge from "../../features/StatusBadge/StatusBadge";
import { longDateLabel } from "../../../utilities/calendar";
import { hebrewDateLabel } from "../../../utilities/hebrewCalendar";
import { candleMinutes, formatZman } from "../../../utilities/zmanim";
import { RADIUS } from "../../../theme/tokens";
import { holidayLabel, holidayTone, parashaLabel } from "./calendarText";

const Row = ({ name, note, at, roundUp, city, next = null, strong = false }) => (
  <Box
    component="li"
    sx={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 2,
      py: 1,
      px: 1.5,
      mx: -1.5,
      borderRadius: `${RADIUS.cover}px`,
      bgcolor: next ? "surface.accentSoft" : "transparent",
    }}
  >
    <Box sx={{ minWidth: 0 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
        <Typography component="span" sx={{ fontSize: 15, fontWeight: strong || next ? 700 : 500 }}>{name}</Typography>
        {next && <StatusBadge tone="indigo" size="small">{next}</StatusBadge>}
      </Box>
      {note && <Typography sx={{ fontSize: 13, color: "text.secondary", lineHeight: 1.3 }}>{note}</Typography>}
    </Box>
    <Typography component="span" sx={{ fontSize: 16, fontWeight: 700, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>
      {formatZman(at, roundUp, city)}
    </Typography>
  </Box>
);

const List = ({ label, children }) => (
  <Box component="ul" aria-label={label} sx={{ listStyle: "none", m: 0, p: 0 }}>{children}</Box>
);

// The chosen day: its two dates, what falls on it, what begins or ends on it,
// and its halachic times.
const DayPanel = ({ day, city }) => {
  "use no memo"; // dates are worded by Intl in i18next's language while rendering: compiled, they would keep the old one
  const { t } = useTranslation("calendar");
  // How each time is reckoned under the chosen method (`_degrees`, `_zmaniyot`).
  const boundaryNote = (b) => {
    if (b.at == null) return t("zmanim.notReached");
    if (b.id === "candles") return t("shabbat.beginsNote", { minutes: candleMinutes(city, day.method) });
    if (b.byDawn) return t("boundaries.byDawnNote", { context: day.method });
    return t(`boundaries.notes.${b.id}`, { context: day.method, defaultValue: "" });
  };
  const zmanNote = (z) => {
    if (z.at == null) return t("zmanim.notReached");
    // Abroad a city is taken at sea level, so "by the city's height" is not said.
    if (day.abroad && (z.id === "sunrise" || z.id === "sunset")) return "";
    return t(`zmanim.notes.${z.id}`, { context: day.method, defaultValue: "" });
  };

  return (
    <SectionCard title={hebrewDateLabel(day.iso)}>
      <Typography sx={{ mt: -2, color: "text.secondary", fontWeight: 500 }}>{longDateLabel(day.iso)}</Typography>
      {(day.isToday || day.holidays.length > 0 || day.parasha.length > 0) && (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 2 }}>
          {day.isToday && <StatusBadge>{t("today")}</StatusBadge>}
          {day.parasha.length > 0 && <StatusBadge tone="indigo">{parashaLabel(t, day.parasha)}</StatusBadge>}
          {day.holidays.map((h) => <StatusBadge key={h.code} tone={holidayTone(h.kind)}>{holidayLabel(t, h)}</StatusBadge>)}
        </Box>
      )}
      {day.boundaries.length > 0 && (
        <Box sx={{ mt: 2, pt: 1, borderTop: 1, borderColor: "divider" }}>
          <List label={t("boundaries.title")}>
            {day.boundaries.map((b) => (
              <Row
                key={b.id}
                name={t(`boundaries.${b.id}`)}
                note={boundaryNote(b)}
                at={b.at}
                roundUp={b.roundUp}
                city={city}
                strong
              />
            ))}
          </List>
        </Box>
      )}
      <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: "divider" }}>
        <Typography component="h3" sx={{ fontSize: 17, fontWeight: 800, mb: 0.5 }}>{t("zmanim.title")}</Typography>
        <List label={t("zmanim.title")}>
          {day.zmanim.map((z) => (
            <Row
              key={z.id}
              name={t(`zmanim.names.${z.id}`)}
              note={zmanNote(z)}
              at={z.at}
              roundUp={z.roundUp}
              city={city}
              next={z.id === day.nextId ? t("zmanim.next") : null}
            />
          ))}
        </List>
      </Box>
    </SectionCard>
  );
};

export default DayPanel;
