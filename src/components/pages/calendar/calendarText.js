// How the calendar page words and colours a holiday (jewishHolidays.js gives
// codes). `t` is the "calendar" namespace's.

export const holidayLabel = (t, { code, day }) =>
  code === "chanukah" && day ? t("holidays.chanukahDay", { day }) : t(`holidays.${code}`);

// "פרשת ויחי", "פרשת מטות–מסעי"; nothing for a Shabbat with no portion of its own.
export const parashaName = (t, ids) => ids.map((id) => t(`parashot.${id}`)).join("–");
export const parashaLabel = (t, ids) => (ids.length ? t("parasha", { name: parashaName(t, ids) }) : "");

const TONES = { yomTov: "indigo", holiday: "indigo", fast: "warning", national: "success" };
export const holidayTone = (kind) => TONES[kind] ?? "neutral";
