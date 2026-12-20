import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import { useTranslation } from "react-i18next";
import { intlLocale } from "../../../i18n/i18n";
import { nameMatches } from "../../../utilities/nameSearch";
import { CITIES } from "../../../utilities/zmanim";

// "עיר" on the calendar page: every city לוח אור החיים publishes (92), in
// alphabetical order in the reader's language, narrowed by what is typed (the
// owner, 2026-12-21). A city is always chosen, so there is no clearing it; a
// half-typed name left behind goes back to the city chosen. A doubled yod or
// vav counts as one, so "קרית" finds "קריית" and "פתח תקוה" finds "פתח תקווה".

// MUI places the arrow, and the room kept for it, on the physical right — in
// Hebrew, over the name. It goes to the line's end here, and the field keeps
// the height and padding of the method select beside it.
const fieldSx = {
  "& .MuiAutocomplete-inputRoot.MuiOutlinedInput-root": { padding: 0, paddingInlineEnd: "39px", flexWrap: "nowrap" },
  "& .MuiAutocomplete-inputRoot.MuiOutlinedInput-root .MuiAutocomplete-input": {
    paddingBlock: "12.5px",
    paddingInlineStart: "16px",
    paddingInlineEnd: 0,
    textOverflow: "ellipsis",
  },
  "& .MuiAutocomplete-inputRoot .MuiAutocomplete-endAdornment": { insetInlineStart: "auto", insetInlineEnd: "8px" },
};

const single = (text) => text.replace(/יי/g, "י").replace(/וו/g, "ו");
const matches = (name, typed) => nameMatches(single(name), single(typed));

const CityField = ({ value, onChange }) => {
  "use no memo"; // sorts by i18next's language while rendering: compiled, it would keep the old order
  const { t } = useTranslation("calendar");
  const name = (id) => t(`cities.${id}`);
  const collator = new Intl.Collator(intlLocale());
  const ids = CITIES.map((city) => city.id).sort((a, b) => collator.compare(name(a), name(b)));
  return (
    <Autocomplete
      options={ids}
      value={value}
      onChange={(_, id) => id && onChange(id)}
      getOptionLabel={name}
      filterOptions={(options, { inputValue }) => options.filter((id) => matches(name(id), inputValue))}
      disableClearable
      autoHighlight
      noOptionsText={t("cityNoMatch")}
      openText={t("cityOpen")}
      closeText={t("cityClose")}
      sx={{ minWidth: 220, ...fieldSx }}
      renderInput={(params) => <TextField {...params} label={t("city")} />}
    />
  );
};

export default CityField;
