import { useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import Popover from "@mui/material/Popover";
import TextField from "@mui/material/TextField";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import { useTranslation } from "react-i18next";
import MonthCalendar from "./MonthCalendar";
import SegmentedControl from "../SegmentedControl/SegmentedControl";
import { CALENDAR_SYSTEMS, laterView, readCalendarKind, rememberCalendarKind } from "./calendarSystems";
import { useDirection } from "../../../i18n/useDirection";
import { todayIso } from "../../../utilities/calendar";
import { RADIUS } from "../../../theme/tokens";

// A range of calendar dates in one field (the owner's design, 2026-12-03): the
// field shows the range — "14 בינו׳ 2026 – 14 בפבר׳ 2026" — and opens two
// calendars side by side, "ממתי" and "עד מתי" (one above the other on a
// phone). Each end can only be chosen where the range stays the right way
// round: "ממתי" not after "עד מתי", neither after `max` nor before `min` (the
// archive's oldest lesson — the owner, 2026-12-16), and the arrows go no
// further than those two months. It replaced the two browser date inputs,
// which were small, worded by the browser and let a typed date turn the range
// inside out.
//
// Over the calendars, "לועזי | עברי" (the owner, 2026-12-17): the same days
// laid out in Gregorian months or in Hebrew ones, and the field worded the
// same way. Only the layout changes — `from` and `to` stay Gregorian dates —
// and the choice is remembered in this browser.
//
// `from`, `to`, `min` and `max` are "YYYY-MM-DD" or ""; `onChange(from, to)`
// gets both.

const DateRangeField = ({ label, from = "", to = "", onChange, min = "", max = todayIso(), error = false, helperText, size = "medium" }) => {
  "use no memo"; // the dates are worded by Intl in i18next's language (calendar.js) while rendering: compiled, they would keep the old one
  const { t } = useTranslation("common");
  const { end } = useDirection();
  // The whole field is the anchor, whichever part of it was pressed, and the
  // calendars open under it flush with its END edge (the owner asked for
  // them level with where the field ends, not hanging past it).
  const fieldRef = useRef(null);
  const [anchor, setAnchor] = useState(null);
  const [kind, setKind] = useState(readCalendarKind);
  const system = CALENDAR_SYSTEMS[kind];

  // The first and last months, and where each calendar opens: on its own
  // date, or near today when it has none — but never before the first month.
  const monthsIn = (sys) => {
    const lastMonth = sys.viewOf(max) ?? sys.viewOf(todayIso());
    const firstMonth = min ? sys.viewOf(min) : null;
    const toStart = sys.viewOf(to) ?? lastMonth;
    const fromStart = sys.viewOf(from) ?? laterView(sys, sys.addMonths(toStart, -1), firstMonth);
    return { firstMonth, lastMonth, fromStart, toStart };
  };
  const { firstMonth, lastMonth } = monthsIn(system);
  const [fromView, setFromView] = useState(() => monthsIn(system).fromStart);
  const [toView, setToView] = useState(() => monthsIn(system).toStart);

  const showViews = (sys) => {
    const { fromStart, toStart } = monthsIn(sys);
    setFromView(fromStart);
    setToView(toStart);
  };

  const open = (event) => {
    showViews(system);
    setAnchor(fieldRef.current ?? event.currentTarget);
  };
  const close = () => setAnchor(null);

  // A view of one calendar means nothing to the other, so both are set again
  // in the same update as the switch.
  const switchCalendar = (next) => {
    setKind(next);
    showViews(CALENDAR_SYSTEMS[next]);
    rememberCalendarKind(next);
  };

  const text = from || to ? `${from ? system.dateLabel(from) : "…"} – ${to ? system.dateLabel(to) : "…"}` : "";

  return (
    <>
      <TextField
        ref={fieldRef}
        label={label}
        value={text}
        placeholder={t("datePicker.any")}
        onClick={open}
        error={error}
        helperText={helperText}
        size={size}
        fullWidth
        slotProps={{
          inputLabel: { shrink: true },
          htmlInput: { readOnly: true, "aria-haspopup": "dialog", style: { cursor: "pointer" } },
          input: {
            sx: { cursor: "pointer" },
            endAdornment: (
              <InputAdornment position="end">
                {(from || to) && (
                  <IconButton
                    size="small"
                    aria-label={t("datePicker.clear")}
                    onClick={(event) => { event.stopPropagation(); onChange("", ""); }}
                  >
                    <CloseRoundedIcon fontSize="small" />
                  </IconButton>
                )}
                <IconButton size="small" aria-label={t("datePicker.open")} onClick={(event) => { event.stopPropagation(); open(event); }}>
                  <CalendarMonthOutlinedIcon fontSize="small" />
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: end }}
        transformOrigin={{ vertical: "top", horizontal: end }}
        slotProps={{ paper: { role: "dialog", "aria-label": label, sx: { mt: 1, p: { xs: 2, sm: 3 }, borderRadius: `${RADIUS.card}px`, maxWidth: "calc(100vw - 32px)" } } }}
      >
        <Box sx={{ display: "flex", justifyContent: "center", mb: { xs: 2, sm: 2.5 } }}>
          <SegmentedControl
            semantics="radio"
            size="small"
            label={t("datePicker.calendar")}
            value={kind}
            onChange={switchCalendar}
            options={[
              { value: "gregorian", label: t("datePicker.gregorian") },
              { value: "hebrew", label: t("datePicker.hebrew") },
            ]}
          />
        </Box>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(280px, 1fr))" }, gap: { xs: 3, sm: 4 } }}>
          <MonthCalendar
            title={t("datePicker.from")}
            view={fromView}
            onView={setFromView}
            value={from}
            onSelect={(iso) => onChange(iso, to)}
            isDisabled={(iso) => (min && iso < min) || iso > (to || max) || iso > max}
            rangeFrom={from}
            rangeTo={to}
            minMonth={firstMonth}
            maxMonth={lastMonth}
            system={system}
          />
          <MonthCalendar
            title={t("datePicker.to")}
            view={toView}
            onView={setToView}
            value={to}
            onSelect={(iso) => onChange(from, iso)}
            isDisabled={(iso) => (min && iso < min) || (from && iso < from) || iso > max}
            rangeFrom={from}
            rangeTo={to}
            minMonth={firstMonth}
            maxMonth={lastMonth}
            system={system}
          />
        </Box>
        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, mt: 2.5 }}>
          <Button size="small" onClick={() => onChange("", "")} disabled={!from && !to}>{t("datePicker.clear")}</Button>
          <Button size="small" variant="contained" onClick={close}>{t("datePicker.done")}</Button>
        </Box>
      </Popover>
    </>
  );
};

export default DateRangeField;
