import { useEffect, useEffectEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { CALENDAR_SYSTEMS, readCalendarKind, rememberCalendarKind, stepsOf } from "../../features/DatePicker/calendarSystems";
import { weekdayLetters, weekStartFor } from "../../../utilities/calendar";
import { dailyStudyOn } from "../../../utilities/dailyStudy";
import { addDays } from "../../../utilities/hebrewCalendar";
import { holidaysOn, isShabbat } from "../../../utilities/jewishHolidays";
import { parashaOn } from "../../../utilities/parasha";
import { useSynagogueDisplay } from "./useSynagogueDisplay";
import { boundariesOn, cityById, isAbroad, methodById, shabbatOf, sunset, todayIn, zmanimFor } from "../../../utilities/zmanim";

// How far the calendar goes. The end is not a round number on purpose: browsers
// take their Hebrew calendar from ICU, which makes the year 5806 a day too long
// (ICU 76: its Rosh Hashanah 5807 is a Tuesday, the molad's a Monday), so from
// Cheshvan 5806, November 2045, its dates are a day off.
const FIRST_DAY = "1900-01-01";
const LAST_DAY = "2045-08-31";

// The city, and the method of reckoning (zmanim.js → DAWN_METHODS), are kept in
// this browser as stored; cityById and methodById turn what is stored into one
// still offered (the first, else). In a try, because localStorage can throw.
const recall = (key) => {
  try { return localStorage.getItem(key); } catch { return null; }
};
const remember = (key, value) => {
  try { localStorage.setItem(key, value); } catch { /* not remembered */ }
};
const CITY_KEY = "zmanimCity";
const METHOD_KEY = "zmanimMethod";

// Everything the clock decides on this page: the city's date, whether its sun
// has set, and which of today's times is next. The page is drawn again when
// one of these changes — not every half minute, which redrew the whole month.
const clockState = (now, city, method) => {
  const today = todayIn(city, now);
  const next = zmanimFor(today, city, method).find((z) => z.at > now)?.id;
  return `${today} ${now >= sunset(today, city, method)} ${next}`;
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
  const [cityId, setCityId] = useState(() => recall(CITY_KEY));
  const [methodId, setMethodId] = useState(() => recall(METHOD_KEY));
  // null follows today, so a page left open past midnight moves on by itself.
  const [chosen, setChosen] = useState(null);
  const [shown, setShown] = useState(null);

  const city = cityById(cityId);
  const method = methodById(methodId);

  // Half a minute late at most, as before; but `now` moves only when the page
  // would show something else for it.
  const tick = useEffectEvent(() => {
    const at = Date.now();
    if (clockState(at, city, method) !== clockState(now, city, method)) setNow(at);
  });
  useEffect(() => {
    const timer = setInterval(tick, 30_000);
    return () => clearInterval(timer);
  }, []);

  // Abroad: the city's own date, and the diaspora's holidays and portions.
  const abroad = isAbroad(city);
  const today = todayIn(city, now);
  const selected = chosen ?? today;
  const system = CALENDAR_SYSTEMS[kind];
  const other = CALENDAR_SYSTEMS[system.other];
  const view = shown ?? system.viewOf(today);
  const firstView = system.viewOf(FIRST_DAY);
  const lastView = system.viewOf(LAST_DAY);

  const weekStart = weekStartFor(i18n.language);
  const cells = system.grid(view, weekStart).map((cell) => ({
    ...cell,
    other: other.dayLabel(cell.iso),
    holidays: holidaysOn(cell.iso, abroad),
    shabbat: isShabbat(cell.iso),
    parasha: parashaOn(cell.iso, abroad),
    // The one time a printed calendar puts in the square: when the holy day
    // comes in, or goes out.
    boundary: boundariesOn(cell.iso, city, method).find((b) => ["candles", "candlesNight", "restEnds"].includes(b.id)) ?? null,
  }));
  const days = cells.filter((cell) => cell.inMonth);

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

  const synagogue = useSynagogueDisplay();

  // A day's times, and which of them is next when the day is today.
  const timesOf = (iso) => {
    const zmanim = zmanimFor(iso, city, method);
    return { iso, zmanim, method, abroad, nextId: iso === today ? zmanim.find((z) => z.at > now)?.id ?? null : null };
  };
  const shabbat = shabbatOf(today, city, method);

  return {
    today,
    // After sunset the Hebrew date is already the next day's.
    afterSunset: now >= sunset(today, city, method) ? addDays(today, 1) : null,
    city,
    abroad,
    // `now` too: it may be hours old, and another city has another date.
    chooseCity: (id) => { setCityId(id); setNow(Date.now()); remember(CITY_KEY, id); },
    method,
    chooseMethod: (id) => { setMethodId(id); setNow(Date.now()); remember(METHOD_KEY, id); },
    shabbat: { ...shabbat, parasha: parashaOn(shabbat.shabbat, abroad) },
    board: {
      kind,
      switchKind,
      cells,
      weekdays: weekdayLetters(weekStart),
      monthLabel: system.monthLabel(view),
      yearLabel: system.yearLabel(view),
      otherLabel: spanLabel(other, days[0].iso, days.at(-1).iso),
      steps: stepsOf(system, view, firstView, lastView),
      show: setShown,
      goToday: () => { setChosen(null); setShown(null); },
      events: monthEvents(days),
      parashot: days.filter((d) => d.parasha.length > 0),
      selected,
      selectDay,
      city,
    },
    study: dailyStudyOn(selected),
    // Always today's, whichever day is chosen: it hangs on a wall.
    synagogue: { ...synagogue, day: timesOf(today) },
    day: {
      ...timesOf(selected),
      isToday: selected === today,
      holidays: holidaysOn(selected, abroad),
      parasha: parashaOn(selected, abroad),
      boundaries: boundariesOn(selected, city, method),
    },
  };
};
