import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import { useTranslation } from "react-i18next";
import { intlLocale } from "../../../i18n/i18n";
import { nameMatches } from "../../../utilities/nameSearch";
import { CITIES, isAbroad } from "../../../utilities/zmanim";

// "עיר" on the calendar page: every city לוח אור החיים publishes (92), then
// cities abroad, grouped by country — Israel first, the rest in alphabetical
// order, as the cities in each — in the reader's language, and narrowed by
// what is typed, of the city's name or its country's (the owner, 2026-12-21).
// The countries are named by the browser (Intl.DisplayNames), not by us. A city is always chosen, so there is no clearing it; a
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
  // Each city's words looked up once, then sorted: a sort that looked them up in
  // its comparator asked for them some 1,500 times (76 ms a render).
  const regions = new Intl.DisplayNames(intlLocale(), { type: "region" });
  const collator = new Intl.Collator(intlLocale());
  const rows = CITIES.map((city) => ({ id: city.id, abroad: isAbroad(city), name: t(`cities.${city.id}`), country: regions.of(city.country ?? "IL") }))
    .sort((a, b) => a.abroad - b.abroad || collator.compare(a.country, b.country) || collator.compare(a.name, b.name));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const name = (id) => byId.get(id).name;
  const country = (id) => byId.get(id).country;
  return (
    <Autocomplete
      options={rows.map((row) => row.id)}
      value={value}
      onChange={(_, id) => id && onChange(id)}
      getOptionLabel={name}
      groupBy={country}
      filterOptions={(options, { inputValue }) => options.filter((id) => matches(name(id), inputValue) || matches(country(id), inputValue))}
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
