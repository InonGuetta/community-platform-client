import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import { useTranslation } from "react-i18next";
import { creatorDisplayName } from "../../../../utilities/creatorPage";
import { nameMatches } from "../../../../utilities/nameSearch";

// "מרצה / מחבר" in the archive's filter panel: a list to choose from, narrowed
// by what is typed (the owner, 2026-12-19). Typing only narrows the list — the
// archive is filtered once a name is chosen, with the mouse or Enter, and a
// half-typed name left behind goes back to what was chosen before. Emptying the
// field is every lecturer, so there is no "הכל" among the names.

// MUI places the arrow and the clear button, and the room kept for them, on the
// physical right — in Hebrew, over the name. Both go to the line's end here,
// and the field keeps the height and padding of the select beside it.
const fieldSx = {
  "& .MuiAutocomplete-inputRoot.MuiOutlinedInput-root.MuiInputBase-sizeSmall": {
    padding: 0,
    paddingInlineEnd: "36px",
    flexWrap: "nowrap",
  },
  // Wider once the clear button is there beside the arrow.
  "&.MuiAutocomplete-hasClearIcon .MuiAutocomplete-inputRoot.MuiOutlinedInput-root.MuiInputBase-sizeSmall": {
    paddingInlineEnd: "64px",
  },
  "& .MuiAutocomplete-inputRoot.MuiOutlinedInput-root .MuiAutocomplete-input": {
    paddingBlock: "8.5px",
    paddingInlineStart: "16px",
    paddingInlineEnd: 0,
    textOverflow: "ellipsis",
  },
  "& .MuiAutocomplete-inputRoot .MuiAutocomplete-endAdornment": { insetInlineStart: "auto", insetInlineEnd: "8px" },
  // Seen without hovering, like the date field's: it is the way back to all.
  "& .MuiAutocomplete-clearIndicator": { visibility: "visible" },
};

const matching = (names, { inputValue }) =>
  names.filter((name) => nameMatches(creatorDisplayName(name), inputValue));

const CreatorField = ({ value = "", names, onChange }) => {
  "use no memo"; // reads i18next outside useTranslation's t while rendering: compiled, it would keep the old language
  const { t } = useTranslation("archive");
  return (
    <Autocomplete
      size="small"
      options={names}
      value={value || null}
      onChange={(_, name) => onChange(name ?? "")}
      getOptionLabel={creatorDisplayName}
      filterOptions={matching}
      autoHighlight
      noOptionsText={t("filter.creatorNoMatch")}
      openText={t("filter.creatorOpen")}
      closeText={t("filter.creatorClose")}
      clearText={t("filter.creatorClear")}
      sx={fieldSx}
      renderInput={(params) => (
        <TextField {...params} label={t("filter.creator")} placeholder={t("filter.creatorPlaceholder")} />
      )}
    />
  );
};

export default CreatorField;
