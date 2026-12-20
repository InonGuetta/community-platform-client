// The arithmetic behind the site's date picker (features/DatePicker): calendar
// dates as "YYYY-MM-DD" strings — the form the archive's filter, its address
// and the server already speak — and the 6×7 grid of one month.
//
// Dates here are calendar dates, not instants: built and read with the local
// Date constructor at noon, so no time zone or summer-time change can move a
// day across midnight. Months are 1–12, as people count them.

import { intlLocale } from "../i18n/i18n";

const pad = (n) => String(n).padStart(2, "0");

export const toIso = (year, month, day) => `${year}-${pad(month)}-${pad(day)}`;

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

// { year, month, day }, or null for anything that is not a real date.
export const parseIso = (iso) => {
  const match = ISO.exec(iso || "");
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day, 12);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return { year, month, day };
};

export const todayIso = (now = new Date()) => toIso(now.getFullYear(), now.getMonth() + 1, now.getDate());

// The month `delta` months away from { year, month }.
export const addMonths = ({ year, month }, delta) => {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
};

// The week starts on Sunday in Hebrew, Yiddish and English, on Monday in
// French and Spanish.
export const weekStartFor = (language) => (language === "fr" || language === "es" ? 1 : 0);

// Six rows of seven days, so the grid never changes height between months:
// the days of the month, and the end of the previous one and the start of the
// next to fill it (inMonth false).
export const monthGrid = (year, month, weekStartsOn = 0) => {
  const first = new Date(year, month - 1, 1, 12);
  const lead = (first.getDay() - weekStartsOn + 7) % 7;
  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(year, month - 1, 1 - lead + i, 12);
    return {
      iso: toIso(date.getFullYear(), date.getMonth() + 1, date.getDate()),
      day: date.getDate(),
      inMonth: date.getMonth() === month - 1,
    };
  });
};

// The words, in the interface's language, through Intl: the month's name,
// the weekdays' one-letter names in grid order, and a date as a short label.
// Hebrew's narrow weekdays come with a geresh ("א׳"); the grid shows the
// letter alone, as a printed calendar does.
export const monthName = (month) =>
  new Intl.DateTimeFormat(intlLocale(), { month: "long" }).format(new Date(2026, month - 1, 1, 12));

export const weekdayLetters = (weekStartsOn = 0) => {
  const format = new Intl.DateTimeFormat(intlLocale(), { weekday: "narrow" });
  // 2026-11-01 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => format.format(new Date(2026, 10, 1 + ((i + weekStartsOn) % 7), 12)).replace(/[׳']/g, ""));
};

export const shortDateLabel = (iso) => {
  const parts = parseIso(iso);
  if (!parts) return "";
  return new Intl.DateTimeFormat(intlLocale(), { day: "numeric", month: "short", year: "numeric" })
    .format(new Date(parts.year, parts.month - 1, parts.day, 12));
};

// "יום ראשון, 20 בדצמבר 2026".
export const longDateLabel = (iso) => {
  const parts = parseIso(iso);
  if (!parts) return "";
  return new Intl.DateTimeFormat(intlLocale(), { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    .format(new Date(parts.year, parts.month - 1, parts.day, 12));
};
