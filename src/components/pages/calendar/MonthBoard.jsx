import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import SectionCard from "../../features/SectionCard/SectionCard";
import SegmentedControl from "../../features/SegmentedControl/SegmentedControl";
import Stepper from "../../features/DatePicker/Stepper";
import { shortDateLabel } from "../../../utilities/calendar";
import { RADIUS } from "../../../theme/tokens";
import DayCell from "./DayCell";
import { holidayLabel, holidayTone, parashaName } from "./calendarText";

// A heading and rows that open a day: [{ key, iso, name, color, dates }].
const DayList = ({ title, rows, onSelect, sx }) => (
  <Box sx={sx}>
    <Typography component="h3" sx={{ fontSize: 17, fontWeight: 800, mt: 3, mb: 0.5, px: 1 }}>{title}</Typography>
    <Box component="ul" aria-label={title} sx={{ listStyle: "none", m: 0, p: 0 }}>
      {rows.map((row) => (
        <Box component="li" key={row.key}>
          <ButtonBase
            onClick={() => onSelect(row.iso)}
            sx={{ width: "100%", justifyContent: "space-between", gap: 2, textAlign: "start", fontFamily: "inherit", p: 1, borderRadius: `${RADIUS.cover}px`, "&:hover": { bgcolor: "surface.fill" } }}
          >
            <Box component="span" sx={{ fontSize: 15, fontWeight: 600, color: row.color }}>{row.name}</Box>
            <Box component="span" sx={{ fontSize: 14, color: "text.secondary", textAlign: "end" }}>{row.dates}</Box>
          </ButtonBase>
        </Box>
      ))}
    </Box>
  </Box>
);

// The month, laid out by either calendar, each day carrying both dates; and
// under it its holidays, and on a phone, whose squares have no room for a name,
// its Shabbatot's portions.
const MonthBoard = ({ board, today }) => {
  "use no memo"; // dates are worded by Intl in i18next's language while rendering: compiled, they would keep the old one
  const { t } = useTranslation("calendar");
  const { kind, cells, weekdays, monthLabel, yearLabel, otherLabel, events, selected, atStart, atEnd } = board;

  return (
    <SectionCard sx={{ p: { xs: 1.5, sm: 3 } }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1.5, mb: 1 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
          <Stepper
            label={monthLabel}
            onPrev={() => board.stepMonth(-1)}
            onNext={() => board.stepMonth(1)}
            prevDisabled={atStart}
            nextDisabled={atEnd}
            prevLabel={t("common:datePicker.prevMonth")}
            nextLabel={t("common:datePicker.nextMonth")}
          />
          <Stepper
            label={yearLabel}
            onPrev={() => board.stepYear(-1)}
            onNext={() => board.stepYear(1)}
            prevDisabled={atStart}
            nextDisabled={atEnd}
            prevLabel={t("common:datePicker.prevYear")}
            nextLabel={t("common:datePicker.nextYear")}
          />
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Button size="small" onClick={board.goToday}>{t("today")}</Button>
          <SegmentedControl
            semantics="radio"
            size="small"
            label={t("common:datePicker.calendar")}
            value={kind}
            onChange={board.switchKind}
            options={[
              { value: "gregorian", label: t("common:datePicker.gregorian") },
              { value: "hebrew", label: t("common:datePicker.hebrew") },
            ]}
          />
        </Box>
      </Box>
      <Typography sx={{ color: "text.secondary", fontWeight: 600, mb: 2, px: 1 }}>{otherLabel}</Typography>

      <Box role="grid" aria-label={`${monthLabel} ${yearLabel}`} sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 0.5 }}>
        {weekdays.map((letter, i) => (
          <Typography key={i} component="span" role="columnheader" sx={{ textAlign: "center", fontSize: 13, fontWeight: 600, color: "text.secondary", pb: 0.5 }}>
            {letter}
          </Typography>
        ))}
        {cells.map((cell) => (
          <DayCell key={cell.iso} cell={cell} selected={cell.iso === selected} isToday={cell.iso === today} onSelect={board.selectDay} city={board.city} />
        ))}
      </Box>

      <DayList
        title={t("monthEvents")}
        onSelect={board.selectDay}
        rows={events.map((e) => ({
          key: `${e.code}-${e.from}`,
          iso: e.from,
          name: holidayLabel(t, e),
          color: `badge.${holidayTone(e.kind)}.fg`,
          dates: e.from === e.to ? shortDateLabel(e.from) : `${shortDateLabel(e.from)} – ${shortDateLabel(e.to)}`,
        }))}
      />
      <DayList
        title={t("monthParashot")}
        onSelect={board.selectDay}
        rows={board.parashot.map(({ iso, parasha }) => ({ key: iso, iso, name: parashaName(t, parasha), color: "text.primary", dates: shortDateLabel(iso) }))}
        sx={{ display: { sm: "none" } }}
      />
    </SectionCard>
  );
};

export default MonthBoard;
