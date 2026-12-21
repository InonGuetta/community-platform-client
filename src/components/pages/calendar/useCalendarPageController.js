import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CALENDAR_SYSTEMS, clampView, readCalendarKind, rememberCalendarKind } from "../../features/DatePicker/calendarSystems";
import { monthName, parseIso, weekdayLetters, weekStartFor } from "../../../utilities/calendar";
import { addDays, hebrewDayLabel, hebrewMonthName, hebrewParts } from "../../../utilities/hebrewCalendar";
import { holidaysOn, isShabbat } from "../../../utilities/jewishHolidays";
import { parashaOn } from "../../../utilities/parasha";
import { boundariesOn, cityById, isAbroad, methodById, shabbatOf, sunset, todayIn, zmanimFor } from "../../../utilities/zmanim";

// How far the calendar goes. The end is not a round number on purpose: browsers
// take their Hebrew calendar from ICU, which makes the year 5806 a day too long
// (ICU 76: its Rosh Hashanah 5807 is a Tuesday, the molad's a Monday), so from
// Cheshvan 5806, November 2045, its dates are a day off.
const FIRST_DAY = "1900-01-01";
const LAST_DAY = "2045-08-31";

// The city, and the method of reckoning (zmanim.js → DAWN_METHODS), are kept in
// this browser. A value that is no longer offered falls back to the first.
const readChoice = (key, byId) => () => {
  try {
    return byId(localStorage.getItem(key));
  } catch {
    return byId(null);
  }
};
const remember = (key, value) => {
  try { localStorage.setItem(key, value); } catch { /* not remembered */ }
};
const CITY_KEY = "zmanimCity";
const METHOD_KEY = "zmanimMethod";
const readCity = readChoice(CITY_KEY, (id) => cityById(id).id);
const readMethod = readChoice(METHOD_KEY, methodById);

// The day as the other calendar counts it, small beside the cell's own number;
// with the month's name on that month's first day.
const otherDay = (kind, iso) => {
  if (kind === "gregorian") {
    const { day } = hebrewParts(iso);
    return day === 1 ? `${hebrewDayLabel(day)} ${hebrewMonthName(iso)}` : String(hebrewDayLabel(day));
  }
  const { day, month } = parseIso(iso);
  return day === 1 ? `${day} ${monthName(month)}` : String(day);
};

// The shown month in the other calendar: "כסלו – טבת תשפ״ז", or with both years
// where a new one starts in the middle.
const spanLabel = (system, first, last) => {
  const [a, b] = [system.viewOf(first), system.viewOf(last)];
  const end = `${system.monthLabel(b)} ${system.yearLabel(b)}`;
  if (system.key(a) === system.key(b)) return end;
  const sameYear = system.yearLabel(a) === system.yearLabel(b);
  return `${system.monthLabel(a)}${sameYear ? "" : ` ${system.yearLabel(a)}`} – ${end}`;
};

// The month's holidays, each once: [{ code, kind, from, to }]. Days of the same
// one in a row (Chanukah, Chol HaMoed) are one entry.
export const monthEvents = (days) => {
  const events = [];
  for (const { iso, holidays } of days) {
    for (const { code, kind } of holidays) {
      const running = events.find((e) => e.code === code && e.to === addDays(iso, -1));
      if (running) running.to = iso;
      else events.push({ code, kind, from: iso, to: iso });
    }
  }
  return events;
};

// The calendar page: which month is shown and in which calendar, the chosen day
// and city, and everything computed from them. Nothing here asks the server.
export const useCalendarPageController = () => {
  "use no memo"; // month names and Hebrew day letters are read from i18next while rendering: compiled, they would keep the old language
  const { i18n } = useTranslation("calendar");
  const [now, setNow] = useState(() => Date.now());
  const [kind, setKind] = useState(readCalendarKind);
  const [cityId, setCityId] = useState(readCity);
  const [method, setMethod] = useState(readMethod);
  // null follows today, so a page left open past midnight moves on by itself.
  const [chosen, setChosen] = useState(null);
  const [shown, setShown] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const city = cityById(cityId);
  // Abroad: the city's own date, and the diaspora's holidays and portions.
  const abroad = isAbroad(city);
  const today = todayIn(city, now);
  const selected = chosen ?? today;
  const system = CALENDAR_SYSTEMS[kind];
  const other = CALENDAR_SYSTEMS[kind === "gregorian" ? "hebrew" : "gregorian"];
  const view = shown ?? system.viewOf(today);
  const firstView = system.viewOf(FIRST_DAY);
  const lastView = system.viewOf(LAST_DAY);

  const weekStart = weekStartFor(i18n.language);
  const cells = system.grid(view, weekStart).map((cell) => ({
    ...cell,
    other: otherDay(kind, cell.iso),
    holidays: holidaysOn(cell.iso, abroad),
    shabbat: isShabbat(cell.iso),
    parasha: parashaOn(cell.iso, abroad),
    // The one time a printed calendar puts in the square: when the holy day
    // comes in, or goes out.
    boundary: boundariesOn(cell.iso, city, method).find((b) => ["candles", "candlesNight", "restEnds"].includes(b.id)) ?? null,
  }));
  const days = cells.filter((cell) => cell.inMonth);

  const move = (target) => setShown(clampView(system, target, firstView, lastView));

  const selectDay = (iso) => {
    if (iso < FIRST_DAY || iso > LAST_DAY) return;
    setChosen(iso === today ? null : iso);
    setShown(system.viewOf(iso));
  };

  const switchKind = (next) => {
    setKind(next);
    rememberCalendarKind(next);
    // The month holding the chosen day, if it is on screen; else the one on screen.
    const anchor = days.some((d) => d.iso === selected) ? selected : days[0].iso;
    setShown(CALENDAR_SYSTEMS[next].viewOf(anchor));
  };

  const zmanim = zmanimFor(selected, city, method);
  const shabbat = shabbatOf(today, city, method);

  return {
    today,
    // After sunset the Hebrew date is already the next day's.
    afterSunset: now >= sunset(today, city, method) ? addDays(today, 1) : null,
    city,
    abroad,
    chooseCity: (id) => { setCityId(id); remember(CITY_KEY, id); },
    method,
    chooseMethod: (id) => { setMethod(methodById(id)); remember(METHOD_KEY, id); },
    shabbat: { ...shabbat, parasha: parashaOn(shabbat.shabbat, abroad) },
    board: {
      kind,
      switchKind,
      cells,
      weekdays: weekdayLetters(weekStart),
      monthLabel: system.monthLabel(view),
      yearLabel: system.yearLabel(view),
      otherLabel: spanLabel(other, days[0].iso, days.at(-1).iso),
      atStart: system.key(view) <= system.key(firstView),
      atEnd: system.key(view) >= system.key(lastView),
      stepMonth: (delta) => move(system.addMonths(view, delta)),
      stepYear: (delta) => move(system.addYears(view, delta)),
      goToday: () => { setChosen(null); setShown(null); },
      events: monthEvents(days),
      parashot: days.filter((d) => d.parasha.length > 0),
      selected,
      selectDay,
      city,
    },
    day: {
      iso: selected,
      isToday: selected === today,
      holidays: holidaysOn(selected, abroad),
      parasha: parashaOn(selected, abroad),
      boundaries: boundariesOn(selected, city, method),
      zmanim,
      method,
      abroad,
      nextId: selected === today ? zmanim.find((z) => z.at > now)?.id ?? null : null,
    },
  };
};
