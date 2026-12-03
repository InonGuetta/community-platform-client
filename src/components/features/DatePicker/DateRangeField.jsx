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
import { useDirection } from "../../../i18n/useDirection";
import { addMonths, parseIso, shortDateLabel, todayIso } from "../../../utilities/calendar";
import { RADIUS } from "../../../theme/tokens";

// A range of calendar dates in one field (the owner's design, 2026-12-03): the
// field shows the range — "14 בינו׳ 2026 – 14 בפבר׳ 2026" — and opens two
// calendars side by side, "ממתי" and "עד מתי" (one above the other on a
// phone). Each end can only be chosen where the range stays the right way
// round: "ממתי" not after "עד מתי", neither after `max`. It replaced the two
// browser date inputs, which were small, worded by the browser and let a
// typed date turn the range inside out.
//
// `from` and `to` are "YYYY-MM-DD" or ""; `onChange(from, to)` gets both.

const monthOf = (iso, fallback) => {
  const parts = parseIso(iso);
  return parts ? { year: parts.year, month: parts.month } : fallback;
};

const DateRangeField = ({ label, from = "", to = "", onChange, max = todayIso(), error = false, helperText, size = "medium" }) => {
  "use no memo"; // the dates are worded by Intl in i18next's language (calendar.js) while rendering: compiled, they would keep the old one
  const { t } = useTranslation("common");
  const { end } = useDirection();
  // The whole field is the anchor, whichever part of it was pressed, and the
  // calendars open under it flush with its END edge (the owner asked for
  // them level with where the field ends, not hanging past it).
  const fieldRef = useRef(null);
  const [anchor, setAnchor] = useState(null);
  const thisMonth = monthOf(max, monthOf(todayIso(), { year: 2026, month: 1 }));
  const [fromView, setFromView] = useState(() => monthOf(from, addMonths(thisMonth, -1)));
  const [toView, setToView] = useState(() => monthOf(to, thisMonth));

  const open = (event) => {
    // Each calendar opens on its own date, or near today when it has none.
    setFromView(monthOf(from, addMonths(monthOf(to, thisMonth), -1)));
    setToView(monthOf(to, thisMonth));
    setAnchor(fieldRef.current ?? event.currentTarget);
  };
  const close = () => setAnchor(null);

  const text = from || to ? `${from ? shortDateLabel(from) : "…"} – ${to ? shortDateLabel(to) : "…"}` : "";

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
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(280px, 1fr))" }, gap: { xs: 3, sm: 4 } }}>
          <MonthCalendar
            title={t("datePicker.from")}
            view={fromView}
            onView={setFromView}
            value={from}
            onSelect={(iso) => onChange(iso, to)}
            isDisabled={(iso) => iso > (to || max) || iso > max}
            rangeFrom={from}
            rangeTo={to}
          />
          <MonthCalendar
            title={t("datePicker.to")}
            view={toView}
            onView={setToView}
            value={to}
            onSelect={(iso) => onChange(from, iso)}
            isDisabled={(iso) => (from && iso < from) || iso > max}
            rangeFrom={from}
            rangeTo={to}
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
