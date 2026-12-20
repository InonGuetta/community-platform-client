import { addMonths, monthGrid, monthName, parseIso, shortDateLabel, toIso } from "../../../utilities/calendar";
import {
  addHebrewMonths,
  addHebrewYears,
  hebrewDateLabel,
  hebrewMonthGrid,
  hebrewMonthName,
  hebrewMonthStart,
  hebrewYearLabel,
} from "../../../utilities/hebrewCalendar";

// The two ways the date picker lays out days (the owner, 2026-12-17): by
// Gregorian months ("לועזי") or by Hebrew ones ("עברי"). MonthCalendar asks
// one of these for everything that depends on which: its grid, the labels
// over it, and where the arrows go. Either way the days chosen are
// "YYYY-MM-DD", so the filter, the address and the server never know which
// calendar they were chosen in.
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
};

export const CALENDAR_SYSTEMS = { gregorian: GREGORIAN, hebrew: HEBREW };

// The later of two views of one system (`b` may be null).
export const laterView = (system, a, b) => (b && system.key(b) > system.key(a) ? b : a);

// `view` held between two others of its system (either may be null): a step past
// the end lands on it.
export const clampView = (system, view, min, max) => {
  if (min && system.key(view) < system.key(min)) return min;
  if (max && system.key(view) > system.key(max)) return max;
  return view;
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
