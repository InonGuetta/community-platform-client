import { addMonths, monthGrid, monthName, parseIso, shortDateLabel, toIso } from "../../../utilities/calendar";
import {
  addHebrewMonths,
  addHebrewYears,
  hebrewDateLabel,
  hebrewDayLabel,
  hebrewMonthGrid,
  hebrewMonthName,
  hebrewMonthStart,
  hebrewParts,
  hebrewYearLabel,
} from "../../../utilities/hebrewCalendar";

// The two ways the date picker lays out days (the owner, 2026-12-17): by
// Gregorian months ("לועזי") or by Hebrew ones ("עברי"). MonthCalendar asks
// one of these for everything that depends on which: its grid, the labels
// over it, and where the arrows go. Either way the days chosen are
// "YYYY-MM-DD", so the filter, the address and the server never know which
// calendar they were chosen in.
//
// `dayLabel(iso)` is a day as this calendar numbers it, small beside the other
// calendar's number on the calendar page — with the month's name on its first
// day; `other` is the system that shows it there.
//
// A view is one month as the system knows it — { year, month } in Gregorian,
// { start } (the Gregorian date of its first day) in Hebrew — and `key(view)`
// turns it into a string that sorts in time, for the first and last months.

export const GREGORIAN = {
  kind: "gregorian",
  viewOf: (iso) => {
    const parts = parseIso(iso);
    return parts ? { year: parts.year, month: parts.month } : null;
  },
  key: ({ year, month }) => toIso(year, month, 1),
  addMonths: (view, delta) => addMonths(view, delta),
  addYears: (view, delta) => addMonths(view, 12 * delta),
  grid: (view, weekStart) => monthGrid(view.year, view.month, weekStart),
  monthLabel: (view) => monthName(view.month),
  yearLabel: (view) => String(view.year),
  dateLabel: shortDateLabel,
  dayLabel: (iso) => {
    const { day, month } = parseIso(iso);
    return day === 1 ? `${day} ${monthName(month)}` : String(day);
  },
  other: "hebrew",
};

export const HEBREW = {
  kind: "hebrew",
  viewOf: (iso) => (parseIso(iso) ? { start: hebrewMonthStart(iso) } : null),
  key: ({ start }) => start,
  addMonths: ({ start }, delta) => ({ start: addHebrewMonths(start, delta) }),
  addYears: ({ start }, delta) => ({ start: addHebrewYears(start, delta) }),
  grid: ({ start }, weekStart) => hebrewMonthGrid(start, weekStart),
  monthLabel: ({ start }) => hebrewMonthName(start),
  yearLabel: ({ start }) => hebrewYearLabel(start),
  dateLabel: hebrewDateLabel,
  dayLabel: (iso) => {
    const { day } = hebrewParts(iso);
    return day === 1 ? `${hebrewDayLabel(day)} ${hebrewMonthName(iso)}` : String(hebrewDayLabel(day));
  },
  other: "gregorian",
};

export const CALENDAR_SYSTEMS = { gregorian: GREGORIAN, hebrew: HEBREW };

// The later of two views of one system (`b` may be null).
export const laterView = (system, a, b) => (b && system.key(b) > system.key(a) ? b : a);

// The arrows of `view`, held between two other views of its system (either may
// be null): whether each end is reached — its arrow greyed — and where a step of
// `delta` months or years lands, a step past the end landing on it.
export const stepsOf = (system, view, min, max) => {
  const { key } = system;
  const clamp = (target) => {
    if (min && key(target) < key(min)) return min;
    if (max && key(target) > key(max)) return max;
    return target;
  };
  return {
    atStart: Boolean(min) && key(view) <= key(min),
    atEnd: Boolean(max) && key(view) >= key(max),
    month: (delta) => clamp(system.addMonths(view, delta)),
    year: (delta) => clamp(system.addYears(view, delta)),
  };
};

// Which calendar the reader last chose, remembered in this browser. In a try,
// because localStorage can throw, and can hold anything.
const KEY = "datePickerCalendar";

export const readCalendarKind = () => {
  try {
    return localStorage.getItem(KEY) === "hebrew" ? "hebrew" : "gregorian";
  } catch {
    return "gregorian";
  }
};

export const rememberCalendarKind = (kind) => {
  try { localStorage.setItem(KEY, kind); } catch { /* not remembered */ }
};
