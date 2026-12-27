// The Hebrew calendar for the site's date picker (the owner, 2026-12-17): the
// same days as calendar.js — "YYYY-MM-DD" strings, which the archive's filter
// and the server keep speaking — grouped into Hebrew months instead of
// Gregorian ones. Choosing in Hebrew changes how the days are laid out and
// named, never what is stored or sent.
//
// The calendar itself (where each month begins, how long it is, which years
// carry a second Adar) is Intl's "hebrew" calendar; nothing here computes a
// molad. A Hebrew month is known by the Gregorian date of its first day, so
// two months compare as two strings.
//
// Intl writes the day and the year in digits even with -nu-hebr (Node's and
// Chrome's ICU both), so the Hebrew letters are counted here: hebrewNumeral.

import i18n, { intlLocale } from "../i18n/i18n";
import { dateFormat, dateOf, parseIso, toIso } from "./calendar";

// The day `delta` days after `iso`, at local noon so no clock change moves it.
export const addDays = (iso, delta) => {
  const { year, month, day } = parseIso(iso);
  const date = new Date(year, month - 1, day + delta, 12);
  return toIso(date.getFullYear(), date.getMonth() + 1, date.getDate());
};

// Numbers, and an English month name as the month's identity ("Adar I"):
// independent of the interface's language.
const PARTS = new Intl.DateTimeFormat("en-u-ca-hebrew", { day: "numeric", month: "long", year: "numeric" });

// { day, month, year } of `iso` in the Hebrew calendar — 7 Tevet 5787 is
// { day: 7, month: "Tevet", year: 5787 }.
export const hebrewParts = (iso) => {
  const parts = Object.fromEntries(PARTS.formatToParts(dateOf(iso)).map((p) => [p.type, p.value]));
  return { day: Number(parts.day), month: parts.month, year: Number(parts.year) };
};

// The first day of the Hebrew month `iso` falls in.
export const hebrewMonthStart = (iso) => addDays(iso, 1 - hebrewParts(iso).day);

// A Hebrew month has 29 or 30 days: the 30th day after the 1st is either its
// own 30th or the next month's 1st.
const nextMonthStart = (start) => {
  const day30 = addDays(start, 29);
  return hebrewParts(day30).day === 1 ? day30 : addDays(start, 30);
};

// The first day of the Hebrew month `delta` months from the one starting `start`.
export const addHebrewMonths = (start, delta) => {
  let at = start;
  for (let i = 0; i < Math.abs(delta); i += 1) {
    at = delta > 0 ? nextMonthStart(at) : hebrewMonthStart(addDays(at, -1));
  }
  return at;
};

// The same month `delta` years on. Twelve months, or thirteen when a leap
// year (a second Adar) lies between; a month the other year lacks (Adar II in
// a common year) lands on the twelfth.
export const addHebrewYears = (start, delta) => {
  const name = hebrewParts(start).month;
  const sign = Math.sign(delta);
  let at = start;
  for (let i = 0; i < Math.abs(delta); i += 1) {
    const twelve = addHebrewMonths(at, 12 * sign);
    const thirteen = addHebrewMonths(twelve, sign);
    at = hebrewParts(thirteen).month === name && hebrewParts(twelve).month !== name ? thirteen : twelve;
  }
  return at;
};

// Six rows of seven days, the shape monthGrid gives: the month that starts on
// `start`, filled out with the end of the one before and the start of the
// next (inMonth false). `day` is the label to show.
export const hebrewMonthGrid = (start, weekStartsOn = 0) => {
  const lead = (dateOf(start).getDay() - weekStartsOn + 7) % 7;
  const next = nextMonthStart(start);
  return Array.from({ length: 42 }, (_, i) => {
    const iso = addDays(start, i - lead);
    return { iso, day: hebrewDayLabel(hebrewParts(iso).day), inMonth: iso >= start && iso < next };
  });
};

// ── Words ───────────────────────────────────────────────────────────────────

const ONES = ["", "א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט"];
const TENS = ["", "י", "כ", "ל", "מ", "נ", "ס", "ע", "פ", "צ"];
const HUNDREDS = ["", "ק", "ר", "ש", "ת"];

// A number in Hebrew letters, thousands dropped as a year is written:
// 7 → "ז׳", 15 → "ט״ו", 5787 → "תשפ״ז". `marks: false` leaves the geresh and
// gershayim out, as a printed calendar's grid does.
export const hebrewNumeral = (n, { marks = true } = {}) => {
  let rest = n % 1000;
  let letters = "";
  while (rest >= 400) {
    letters += "ת";
    rest -= 400;
  }
  letters += HUNDREDS[Math.floor(rest / 100)];
  rest %= 100;
  // 15 and 16 are not written יה and יו, which spell the Name.
  if (rest === 15) letters += "טו";
  else if (rest === 16) letters += "טז";
  else letters += TENS[Math.floor(rest / 10)] + ONES[rest % 10];
  if (!marks) return letters;
  return letters.length === 1 ? `${letters}׳` : `${letters.slice(0, -1)}״${letters.slice(-1)}`;
};

// Hebrew and Yiddish write the day and the year in letters; the other
// languages in digits.
const inLetters = () => i18n.language === "he" || i18n.language === "yi";

// A page, a chapter, a paragraph: "כ״ב" or "22".
export const hebrewNumberLabel = (n) => (inLetters() ? hebrewNumeral(n) : String(n));

const localeWithHebrewCalendar = () => [].concat(intlLocale()).map((locale) => `${locale}-u-ca-hebrew`);

// A day of the month as a calendar's square shows it: "י" or 10.
export const hebrewDayLabel = (day) => (inLetters() ? hebrewNumeral(day, { marks: false }) : day);

// The month's name in the interface's language: "טבת", "אדר ב׳", "Tevet".
export const hebrewMonthName = (iso) => dateFormat({ month: "long" }, localeWithHebrewCalendar()).format(dateOf(iso));

export const hebrewYearLabel = (iso) => {
  const { year } = hebrewParts(iso);
  return inLetters() ? hebrewNumeral(year) : String(year);
};

// A whole date: "ז׳ בטבת תשפ״ז" in Hebrew, "7 Tevet 5787" in English.
export const hebrewDateLabel = (iso) => {
  if (!parseIso(iso)) return "";
  if (!inLetters()) {
    // Without the era some languages add to it ("5787 A. M." in French and Spanish).
    return dateFormat({ day: "numeric", month: "long", year: "numeric" }, localeWithHebrewCalendar())
      .formatToParts(dateOf(iso)).filter((part) => part.type !== "era").map((part) => part.value).join("").trim();
  }
  const { day, year } = hebrewParts(iso);
  const month = hebrewMonthName(iso);
  return i18n.language === "he"
    ? `${hebrewNumeral(day)} ב${month} ${hebrewNumeral(year)}`
    : `${hebrewNumeral(day)} ${month} ${hebrewNumeral(year)}`;
};
