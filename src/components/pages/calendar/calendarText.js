// How the calendar page words and colours a holiday (jewishHolidays.js gives
// codes). `t` is the "calendar" namespace's.

export const holidayLabel = (t, { code, day }) =>
  code === "chanukah" && day ? t("holidays.chanukahDay", { day }) : t(`holidays.${code}`);

const TONES = { yomTov: "indigo", holiday: "indigo", fast: "warning", national: "success" };
export const holidayTone = (kind) => TONES[kind] ?? "neutral";
