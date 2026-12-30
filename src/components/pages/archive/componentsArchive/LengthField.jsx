import { useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Popover from "@mui/material/Popover";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import MinutesInput from "./MinutesInput";
import DirectionalIcon from "../../../features/DirectionalIcon/DirectionalIcon";
import { RADIUS } from "../../../../theme/tokens";
import {
  DURATION_OPTIONS, boundsInMinutes, customBounds, customDuration, durationRangeLabel, durationReversed,
} from "../../../../utilities/durationOptions";

// "אורך השיעור" in the archive's filter panel: the ready ranges, and "הזנה
// ידנית" (the owner, 2026-12-19), which opens two lengths under the field —
// from and up to — each in hours and minutes (MinutesInput).
//
// What is typed is a draft until the panel closes, so the archive is asked once
// and not at every press. Closing it any way applies it, as the date field's
// does; a range the wrong way round is never applied, and one left as it was
// changes nothing (opening over "15–30 דקות" to look must not replace it).
// "חזרה" is the one way out that applies nothing: it goes back to the list of
// ranges, which is why the list's being open is held here.

const CUSTOM = "custom";

const LengthField = ({ value = "", onChange }) => {
  "use no memo"; // reads i18next outside useTranslation's t while rendering: compiled, it would keep the old language
  const { t } = useTranslation("archive");
  const fieldRef = useRef(null);
  const [listOpen, setListOpen] = useState(false);
  const [anchor, setAnchor] = useState(null);
  const [draft, setDraft] = useState(() => boundsInMinutes(value));

  const custom = customBounds(value);
  const reversed = durationReversed(draft.from, draft.to);

  const open = () => {
    setDraft(boundsInMinutes(value));
    setAnchor(fieldRef.current);
  };
  const close = () => {
    setAnchor(null);
    const before = boundsInMinutes(value);
    const changed = draft.from !== before.from || draft.to !== before.to;
    if (changed && !reversed) onChange(customDuration(draft.from, draft.to));
  };

  const backToList = () => {
    setAnchor(null);
    setListOpen(true);
  };

  return (
    <>
      <TextField
        ref={fieldRef}
        select
        size="small"
        value={custom ? CUSTOM : value}
        // "הזנה ידנית" is not a value but a way to one: it opens the fields.
        onChange={(e) => { if (e.target.value !== CUSTOM) onChange(e.target.value); }}
        label={t("filter.length")}
        slotProps={{
          // "" is a choice here — every length — so it is said, not left blank.
          inputLabel: { shrink: true },
          select: {
            displayEmpty: true,
            open: listOpen,
            onOpen: () => setListOpen(true),
            onClose: () => setListOpen(false),
            ...(custom && { renderValue: () => durationRangeLabel(custom.from, custom.to) }),
          },
        }}
      >
        <MenuItem value="">{t("filter.lengthAny")}</MenuItem>
        {DURATION_OPTIONS.map((option) => (
          <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
        ))}
        {/* onClick rather than onChange, which a select does not call for the
            option already chosen — and that is how a typed range is edited. */}
        <MenuItem value={CUSTOM} onClick={open}>{t("filter.lengthCustom")}</MenuItem>
      </TextField>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        transformOrigin={{ vertical: "top", horizontal: "center" }}
        slotProps={{ paper: { role: "dialog", "aria-label": t("filter.length"), sx: { mt: 1, p: { xs: 2, sm: 3 }, borderRadius: `${RADIUS.card}px`, maxWidth: "calc(100vw - 32px)" } } }}
      >
        <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: { xs: 2, sm: 4 } }}>
          <MinutesInput
            label={t("filter.lengthFrom")}
            value={draft.from}
            onChange={(from) => setDraft((prev) => ({ ...prev, from }))}
            autoFocus
          />
          <MinutesInput
            label={t("filter.lengthTo")}
            value={draft.to}
            onChange={(to) => setDraft((prev) => ({ ...prev, to }))}
          />
        </Box>
        {/* The range in the words of the cards — and, while "75" is still being
            typed, already what it comes to: 1 hour 15. */}
        <Typography
          aria-live="polite"
          sx={{ mt: 2, fontSize: 14, fontWeight: 500, textAlign: "center", color: reversed ? "error.main" : "text.secondary" }}
        >
          {reversed ? t("filter.lengthOrder") : durationRangeLabel(draft.from, draft.to) || t("filter.lengthAny")}
        </Typography>
        <Box sx={{ display: "flex", gap: 1, mt: 2 }}>
          <Button
            size="small"
            onClick={backToList}
            startIcon={<DirectionalIcon toward="back" shape="chevron" />}
            sx={{ marginInlineEnd: "auto" }}
          >
            {t("tree.back")}
          </Button>
          <Button size="small" onClick={() => setDraft({ from: 0, to: 0 })} disabled={!draft.from && !draft.to}>
            {t("common:datePicker.clear")}
          </Button>
          <Button size="small" variant="contained" onClick={close} disabled={reversed}>
            {t("common:datePicker.done")}
          </Button>
        </Box>
      </Popover>
    </>
  );
};

export default LengthField;
