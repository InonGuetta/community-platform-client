import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import DirectionalIcon from "../DirectionalIcon/DirectionalIcon";
import { weekdayLetters, weekStartFor, todayIso } from "../../../utilities/calendar";
import { GREGORIAN } from "./calendarSystems";

// One month of the site's date picker (the owner's design, 2026-12-03): a
// title ("ממתי"), the year and the month each with its own arrows, the
// weekdays' letters, and six rows of days — the chosen one in a dark circle,
// the days of the neighbouring months faint, a day that may not be chosen
// fainter still and not a button. Between `rangeFrom` and `rangeTo` the days
// are tinted, so the two calendars of a range show the stretch between them.
//
// Layout only: `view` and `value` belong to the caller, who moves the view
// with `onView` and takes a day with `onSelect`. `system` (calendarSystems.js)
// says what a month is — Gregorian by default, or Hebrew — and so what `view`
// looks like. `minMonth` and `maxMonth` (views, optional) are as far as the
// arrows go: a year back from March with November the first month lands on
// November, and the arrow at the edge is greyed out.

const Stepper = ({ label, onPrev, onNext, prevLabel, nextLabel, prevDisabled = false, nextDisabled = false }) => (
  <Box sx={{ display: "flex", alignItems: "center", gap: 0.25 }}>
    <IconButton size="small" onClick={onPrev} disabled={prevDisabled} aria-label={prevLabel} sx={{ color: "text.secondary" }}>
      <DirectionalIcon toward="back" shape="chevron" fontSize="small" />
    </IconButton>
    <Typography component="span" sx={{ fontSize: 16, fontWeight: 700, minWidth: 56, textAlign: "center" }} aria-live="polite">
      {label}
    </Typography>
    <IconButton size="small" onClick={onNext} disabled={nextDisabled} aria-label={nextLabel} sx={{ color: "text.secondary" }}>
      <DirectionalIcon toward="forward" shape="chevron" fontSize="small" />
    </IconButton>
  </Box>
);

const MonthCalendar = ({ title, view, onView, value = "", onSelect, isDisabled = () => false, rangeFrom = "", rangeTo = "", minMonth = null, maxMonth = null, system = GREGORIAN }) => {
  "use no memo"; // month and weekday names come from Intl in i18next's language (calendar.js) while rendering: compiled, they would keep the old one
  const { t, i18n } = useTranslation("common");
  const weekStart = weekStartFor(i18n.language);
  const cells = system.grid(view, weekStart);
  const today = todayIso();
  const inRange = (iso) => Boolean(rangeFrom && rangeTo && iso > rangeFrom && iso < rangeTo);
  const { key } = system;
  const atStart = Boolean(minMonth) && key(view) <= key(minMonth);
  const atEnd = Boolean(maxMonth) && key(view) >= key(maxMonth);
  const move = (target) => {
    if (minMonth && key(target) < key(minMonth)) return onView(minMonth);
    if (maxMonth && key(target) > key(maxMonth)) return onView(maxMonth);
    return onView(target);
  };
  const monthLabel = system.monthLabel(view);
  const yearLabel = system.yearLabel(view);

  return (
    <Box sx={{ minWidth: 0 }}>
      {title && (
        <Typography component="h3" sx={{ fontSize: 20, fontWeight: 800, textAlign: "center", mb: 1.5 }}>
          {title}
        </Typography>
      )}
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 1.5 }}>
        <Stepper
          label={yearLabel}
          onPrev={() => move(system.addYears(view, -1))}
          onNext={() => move(system.addYears(view, 1))}
          prevDisabled={atStart}
          nextDisabled={atEnd}
          prevLabel={t("datePicker.prevYear")}
          nextLabel={t("datePicker.nextYear")}
        />
        <Stepper
          label={monthLabel}
          onPrev={() => move(system.addMonths(view, -1))}
          onNext={() => move(system.addMonths(view, 1))}
          prevDisabled={atStart}
          nextDisabled={atEnd}
          prevLabel={t("datePicker.prevMonth")}
          nextLabel={t("datePicker.nextMonth")}
        />
      </Box>

      <Box role="grid" aria-label={`${monthLabel} ${yearLabel}`} sx={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", rowGap: 0.75 }}>
        {weekdayLetters(weekStart).map((letter, i) => (
          <Typography key={i} component="span" role="columnheader" sx={{ textAlign: "center", fontSize: 13, fontWeight: 600, color: "text.secondary", pb: 0.5 }}>
            {letter}
          </Typography>
        ))}
        {cells.map((cell) => {
          const selected = cell.iso === value;
          const disabled = isDisabled(cell.iso);
          const tinted = !selected && inRange(cell.iso);
          return (
            <Box key={cell.iso} role="gridcell" sx={{ display: "flex", justifyContent: "center", bgcolor: tinted ? "surface.accentSoft" : "transparent" }}>
              <ButtonBase
                onClick={() => onSelect(cell.iso)}
                disabled={disabled}
                aria-pressed={selected}
                aria-current={cell.iso === today ? "date" : undefined}
                aria-label={system.dateLabel(cell.iso)}
                sx={{
                  width: 38,
                  height: 38,
                  borderRadius: "50%",
                  fontSize: 15,
                  fontWeight: selected || cell.inMonth ? 600 : 400,
                  color: selected ? "background.paper" : cell.inMonth ? "text.primary" : "text.disabled",
                  bgcolor: selected ? "text.primary" : "transparent",
                  // Today, when it is not the chosen day: a ring, so it can be found.
                  boxShadow: cell.iso === today && !selected ? (theme) => `inset 0 0 0 1.5px ${theme.palette.divider}` : "none",
                  opacity: disabled ? 0.3 : 1,
                  transition: "background-color .15s, color .15s",
                  "&:hover": { bgcolor: selected ? "text.primary" : "surface.fill" },
                  "&.Mui-focusVisible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "1px" },
                }}
              >
                {cell.day}
              </ButtonBase>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
};

export default MonthCalendar;
