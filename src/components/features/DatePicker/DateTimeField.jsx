import { useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import Popover from "@mui/material/Popover";
import TextField from "@mui/material/TextField";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import { useTranslation } from "react-i18next";
import MonthCalendar from "./MonthCalendar";
import { useDirection } from "../../../i18n/useDirection";
import { parseIso, shortDateLabel, todayIso } from "../../../utilities/calendar";
import { RADIUS } from "../../../theme/tokens";

// A day and a time in one field — the same calendar as DateRangeField, with
// the hour and the minutes under it. For scheduling a session, where it
// replaced the browser's datetime-local input. The value is what that input
// wrote, local "YYYY-MM-DDTHH:mm", so nothing around it changed; a day before
// `min`'s is not a button, and a time earlier on `min`'s own day is left for
// the caller to refuse, as before.

const pad = (n) => String(n).padStart(2, "0");
const HOURS = Array.from({ length: 24 }, (_, h) => pad(h));
const MINUTES = Array.from({ length: 12 }, (_, i) => pad(i * 5));

const split = (value) => {
  const [date = "", time = ""] = (value || "").split("T");
  const [hour = "", minute = ""] = time.split(":");
  return { date, hour, minute };
};

const DateTimeField = ({ label, value = "", onChange, min = "", error = false, helperText }) => {
  "use no memo"; // the date is worded by Intl in i18next's language (calendar.js) while rendering: compiled, it would keep the old one
  const { t } = useTranslation("common");
  const { end } = useDirection();
  // The whole field is the anchor, whichever part of it was pressed, and the
  // calendars open under it flush with its END edge (the owner asked for
  // them level with where the field ends, not hanging past it).
  const fieldRef = useRef(null);
  const [anchor, setAnchor] = useState(null);
  const { date, hour, minute } = split(value);
  const minDate = split(min).date || todayIso();
  const parts = parseIso(date) || parseIso(minDate);
  const [view, setView] = useState({ year: parts.year, month: parts.month });

  const open = (event) => {
    const shown = parseIso(date) || parseIso(minDate);
    setView({ year: shown.year, month: shown.month });
    setAnchor(fieldRef.current ?? event.currentTarget);
  };
  const write = (next) => {
    const merged = { date, hour: hour || "18", minute: minute || "00", ...next };
    onChange(`${merged.date || minDate}T${merged.hour}:${merged.minute}`);
  };
  // A minute the list does not hold (a value written elsewhere) stays choosable.
  const minutes = minute && !MINUTES.includes(minute) ? [...MINUTES, minute].sort() : MINUTES;

  return (
    <>
      <TextField
        ref={fieldRef}
        label={label}
        value={date ? `${shortDateLabel(date)}, ${hour}:${minute}` : ""}
        placeholder={t("datePicker.choose")}
        onClick={open}
        error={error}
        helperText={helperText}
        fullWidth
        slotProps={{
          inputLabel: { shrink: true },
          htmlInput: { readOnly: true, "aria-haspopup": "dialog", style: { cursor: "pointer" } },
          input: {
            sx: { cursor: "pointer" },
            endAdornment: (
              <InputAdornment position="end">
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
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: end }}
        transformOrigin={{ vertical: "top", horizontal: end }}
        slotProps={{ paper: { role: "dialog", "aria-label": label, sx: { mt: 1, p: { xs: 2, sm: 3 }, borderRadius: `${RADIUS.card}px`, width: 340, maxWidth: "calc(100vw - 32px)" } } }}
      >
        <MonthCalendar
          view={view}
          onView={setView}
          value={date}
          onSelect={(iso) => write({ date: iso })}
          isDisabled={(iso) => iso < minDate}
        />
        <Box sx={{ display: "flex", alignItems: "flex-end", gap: 1.5, mt: 2.5 }}>
          {/* The time reads left to right in every language, hours first. */}
          <Box dir="ltr" sx={{ display: "flex", gap: 1, flex: 1 }}>
            <TextField select size="small" label={t("datePicker.hour")} value={hour || "18"} onChange={(e) => write({ hour: e.target.value })} sx={{ flex: 1 }}>
              {HOURS.map((h) => <MenuItem key={h} value={h}>{h}</MenuItem>)}
            </TextField>
            <TextField select size="small" label={t("datePicker.minute")} value={minute || "00"} onChange={(e) => write({ minute: e.target.value })} sx={{ flex: 1 }}>
              {minutes.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
            </TextField>
          </Box>
          <Button size="small" variant="contained" onClick={() => setAnchor(null)} sx={{ minHeight: 40 }}>{t("datePicker.done")}</Button>
        </Box>
      </Popover>
    </>
  );
};

export default DateTimeField;
