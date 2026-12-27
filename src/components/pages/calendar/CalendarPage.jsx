import TvRoundedIcon from "@mui/icons-material/TvRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import PageHeader from "../../features/PageHeader/PageHeader";
import { longDateLabel } from "../../../utilities/calendar";
import { hebrewDateLabel } from "../../../utilities/hebrewCalendar";
import { DAWN_METHODS } from "../../../utilities/zmanim";
import CityField from "./CityField";
import DailyStudySection from "./DailyStudySection";
import DayPanel from "./DayPanel";
import MonthBoard from "./MonthBoard";
import ShabbatCard from "./ShabbatCard";
import SynagogueDisplay from "./SynagogueDisplay";
import { useCalendarPageController } from "./useCalendarPageController";

// The Jewish calendar (the owner, 2026-12-20): Hebrew and Gregorian dates side
// by side, the holidays as kept in Israel, the day's halachic times, and when
// Shabbat comes in and goes out, and what the daily study programs learn. All of it is computed in the browser
// (utilities/jewishHolidays.js, zmanim.js, dailyStudy.js), for the city chosen here and by the
// method of reckoning chosen beside it.
const CalendarPage = () => {
  "use no memo"; // dates are worded by Intl in i18next's language while rendering: compiled, they would keep the old one
  const { t } = useTranslation("calendar");
  const c = useCalendarPageController();

  return (
    <Box>
      <PageHeader
        kicker={t("kicker")}
        title={hebrewDateLabel(c.today)}
        subtitle={
          <>
            {longDateLabel(c.today)}
            {c.afterSunset && (
              <Box component="span" sx={{ display: "block", fontSize: 16, mt: 0.5 }}>
                {t("afterSunset", { date: hebrewDateLabel(c.afterSunset) })}
              </Box>
            )}
          </>
        }
        actions={
          <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: { md: "flex-end" }, gap: 2, maxWidth: 520 }}>
            <CityField value={c.city.id} onChange={c.chooseCity} />
            <TextField select label={t("method")} value={c.method} onChange={(e) => c.chooseMethod(e.target.value)} sx={{ minWidth: 260, maxWidth: "100%" }}>
              {DAWN_METHODS.map((id) => (
                <MenuItem key={id} value={id}>{t(`methods.${id}`)}</MenuItem>
              ))}
            </TextField>
            <Button variant="outlined" startIcon={<TvRoundedIcon />} onClick={c.synagogue.show} sx={{ minHeight: 48 }}>
              {t("zmanim.display")}
            </Button>
          </Box>
        }
      />
      <SynagogueDisplay open={c.synagogue.open} onClose={c.synagogue.hide} day={c.synagogue.day} city={c.city} />
      <ShabbatCard shabbat={c.shabbat} city={c.city} method={c.method} />
      {/* The month and, in the same card, the day's study; the day's times are a
          column of their own beside them, and on a phone come after them. */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1.9fr) minmax(0, 1fr)" },
          gap: 3,
          alignItems: "start",
          mt: 3,
        }}
      >
        <MonthBoard board={c.board} today={c.today}>
          <DailyStudySection iso={c.day.iso} study={c.study} />
        </MonthBoard>
        <DayPanel day={c.day} city={c.city} />
      </Box>
      {c.abroad && <Typography sx={{ mt: 3, fontSize: 14, color: "text.secondary" }}>{t("abroad")}</Typography>}
      <Typography sx={{ mt: c.abroad ? 1 : 3, fontSize: 14, color: "text.secondary" }}>
        {t("disclaimer", { context: c.abroad && c.method === "zmaniyot" ? "zmaniyotAbroad" : c.method })}
      </Typography>
    </Box>
  );
};

export default CalendarPage;
