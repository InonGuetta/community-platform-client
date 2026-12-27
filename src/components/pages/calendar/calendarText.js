// How the calendar page words and colours a holiday (jewishHolidays.js gives
// codes). `t` is the "calendar" namespace's.

export const holidayLabel = (t, { code, day }) =>
  code === "chanukah" && day ? t("holidays.chanukahDay", { day }) : t(`holidays.${code}`);

// "פרשת ויחי", "פרשת מטות–מסעי"; nothing for a Shabbat with no portion of its own.
export const parashaName = (t, ids) => ids.map((id) => t(`parashot.${id}`)).join("–");
export const parashaLabel = (t, ids) => (ids.length ? t("parasha", { name: parashaName(t, ids) }) : "");

const TONES = { yomTov: "indigo", holiday: "indigo", fast: "warning", national: "success" };
export const holidayTone = (kind) => TONES[kind] ?? "neutral";

// How a time of day is reckoned under the day's method, or why it has none.
export const zmanNote = (t, z, day) => {
  if (z.at == null) return t("zmanim.notReached");
  // Abroad a city is taken at sea level, so "by the city's height" is not said.
  if (day.abroad && (z.id === "sunrise" || z.id === "sunset")) return "";
  return t(`zmanim.notes.${z.id}`, { context: day.method, defaultValue: "" });
};
