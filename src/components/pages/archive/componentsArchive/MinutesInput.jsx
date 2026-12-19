import { useState } from "react";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import { useTranslation } from "react-i18next";
import { MAX_CUSTOM_MINUTES, clampMinutes } from "../../../../utilities/durationOptions";

// A length as hours and minutes, held as ONE number of minutes — which is what
// makes the carry: a minute past 59 is the next hour and 00, a minute before
// 1:00 is 0:59, and "75" typed under minutes is 1:15 once the field is left.
// Not while typing: "600" passes through "60", and turning that into 1:00 under
// the cursor would put the last 0 in a different number.
//
// 0 is no length at all, and shows as empty fields.

const HOUR = 60;
const pad = (n) => String(n).padStart(2, "0");

const MinutesInput = ({ label, value = 0, onChange, autoFocus = false }) => {
  const { t } = useTranslation("archive");
  // The field being typed in: its raw text, and the minutes the OTHER one holds.
  const [typing, setTyping] = useState(null);

  const step = (by) => {
    setTyping(null);
    onChange(clampMinutes(value + by));
  };

  const part = (name) => {
    const unit = name === "hour" ? HOUR : 1;
    // While the other field is being typed in, this one waits for it.
    const total = typing && typing.name !== name ? typing.others : value;
    const minutes = total % HOUR;
    const shown = name === "hour" ? String((total - minutes) / HOUR) : pad(minutes);
    const others = typing?.name === name ? typing.others : name === "hour" ? value % HOUR : value - (value % HOUR);
    const unitLabel = t(`common:datePicker.${name}`);
    const fieldLabel = `${label} ${unitLabel}`;

    const type = (text) => {
      const digits = text.replace(/\D/g, "").slice(0, name === "hour" ? 2 : 4);
      setTyping({ name, text: digits, others });
      onChange(clampMinutes(others + Number(digits) * unit));
    };
    const onKeyDown = (event) => {
      if (event.key === "Enter") setTyping(null);
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault(); // the caret would jump to the end of the number
      step(event.key === "ArrowUp" ? unit : -unit);
    };

    return (
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <IconButton size="small" aria-label={t("filter.lengthMore", { field: fieldLabel })} onClick={() => step(unit)} disabled={value >= MAX_CUSTOM_MINUTES}>
          <KeyboardArrowUpIcon fontSize="small" />
        </IconButton>
        <TextField
          size="small"
          autoFocus={autoFocus && name === "minute"}
          value={typing?.name === name ? typing.text : value ? shown : ""}
          placeholder={name === "hour" ? "0" : "00"}
          onChange={(event) => type(event.target.value)}
          onFocus={(event) => event.target.select()}
          onBlur={() => setTyping(null)}
          onKeyDown={onKeyDown}
          slotProps={{ htmlInput: { inputMode: "numeric", autoComplete: "off", "aria-label": fieldLabel, style: { textAlign: "center" } } }}
          sx={{ width: 64 }}
        />
        <IconButton size="small" aria-label={t("filter.lengthLess", { field: fieldLabel })} onClick={() => step(-unit)} disabled={!value}>
          <KeyboardArrowDownIcon fontSize="small" />
        </IconButton>
        <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{unitLabel}</Typography>
      </Box>
    );
  };

  return (
    <Box role="group" aria-label={label}>
      <Typography sx={{ mb: 0.5, fontSize: 14, fontWeight: 600, textAlign: "center" }}>{label}</Typography>
      {/* Hours then minutes, left to right in every language, like a clock. */}
      <Box dir="ltr" sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
        {part("hour")}
        <Typography aria-hidden sx={{ fontWeight: 600, mb: 2 }}>:</Typography>
        {part("minute")}
      </Box>
    </Box>
  );
};

export default MinutesInput;
