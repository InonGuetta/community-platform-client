// The halachic times of a day in a city in Israel, and when Shabbat, a holiday
// and a fast begin and end. Every time is an instant; formatZman words it on
// Israel's clock. Each time's reckoning is said to the reader beside it
// (calendar.json → zmanim.notes, boundaries.notes, shabbat.*Note).
//
// Two methods, the reader's choice (DAWN_METHODS; the owner, 2026-12-20):
//
//   degrees   "לוח ארץ ישראל", the default. The city at sea level. Dawn when the
//             sun is 16.1° below the horizon (standing for 72 minutes) and
//             19.75° (for 90); a fast begins by the earlier · talit 11.5° ·
//             nightfall and the end of a fast 7.083° (three medium stars), the
//             end of Shabbat and yom tov 8.5° (three small stars) · Rabbenu Tam
//             72 minutes after sunset · the Gra's hours from sunrise to sunset,
//             the Magen Avraham's from 16.1° before one to 16.1° after the other.
//
//   zmaniyot  "לוח אור החיים", which follows Rav Ovadia Yosef's rulings, as its
//             published tables show them (karvenu.co.il, checked 2026-12-20).
//             Sunrise and sunset by the city's height (CITIES → height). A
//             seasonal minute is a 720th of the day from sunrise to sunset:
//             dawn 72 of them before sunrise (90 is shown too), and a fast
//             begins then · talit 66 before sunrise · nightfall 13.5 after
//             sunset · Rabbenu Tam 72 after it · the Magen Avraham's day from
//             dawn to Rabbenu Tam · mincha gedola half a seasonal hour after
//             midday, never less than 30 minutes · plag an hour and a quarter
//             (seasonal) before nightfall · a fast ends 20 minutes after sunset,
//             Shabbat and yom tov 30 minutes after it · candles 20 minutes
//             before sunset, in Jerusalem 40.
//
// Both: the Gra's hours (sof zman shema and tefila, midday, mincha ketana)
// from sunrise to sunset, midnight half-way from sunset to the next sunrise.

import { addDays } from "./hebrewCalendar";
import { holidaysOn, isShabbat, isYomTov, weekdayOf } from "./jewishHolidays";
import { HORIZON, sunCrossing } from "./solarTimes";

const MINUTE = 60_000;

export const DAWN_METHODS = ["degrees", "zmaniyot"];
export const methodById = (id) => (DAWN_METHODS.includes(id) ? id : DAWN_METHODS[0]);
const byLuach = (method) => methodById(method) === "zmaniyot";

// `candles` is the local custom: how many minutes before sunset the candles are
// lit (by "degrees"; candleMinutes). `height` (metres) is the one that gives לוח אור החיים's own sunrise and
// sunset for the city, fitted to its tables for 20.12.2026 (to 20 seconds in
// every city): its sunrise is the visible one, so the hills around count too,
// which is why Tiberias, below sea level, and Eilat, under its mountains, are
// at 0. The names are calendar.json → cities.<id>.
export const CITIES = [
  { id: "jerusalem", lat: 31.7683, lng: 35.2137, candles: 40, height: 900 },
  { id: "telAviv", lat: 32.0853, lng: 34.7818, candles: 20, height: 40 },
  { id: "haifa", lat: 32.794, lng: 34.9896, candles: 30, height: 460 },
  { id: "bneiBrak", lat: 32.0849, lng: 34.8352, candles: 20, height: 70 },
  { id: "petahTikva", lat: 32.084, lng: 34.8878, candles: 40, height: 80 },
  { id: "beerSheva", lat: 31.253, lng: 34.7915, candles: 20, height: 340 },
  { id: "ashdod", lat: 31.8044, lng: 34.6553, candles: 20, height: 20 },
  { id: "netanya", lat: 32.3215, lng: 34.8532, candles: 20, height: 40 },
  { id: "beitShemesh", lat: 31.747, lng: 34.9881, candles: 20, height: 340 },
  { id: "modiin", lat: 31.8969, lng: 35.0104, candles: 20, height: 220 },
  { id: "tiberias", lat: 32.7959, lng: 35.531, candles: 20, height: 0 },
  { id: "safed", lat: 32.9646, lng: 35.496, candles: 20, height: 890 },
  { id: "eilat", lat: 29.5577, lng: 34.9519, candles: 20, height: 0 },
];
export const cityById = (id) => CITIES.find((city) => city.id === id) ?? CITIES[0];

const ISRAEL = "Asia/Jerusalem";
const ISRAEL_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: ISRAEL, year: "numeric", month: "2-digit", day: "2-digit" });
const ISRAEL_CLOCK = new Intl.DateTimeFormat("en-GB", { timeZone: ISRAEL, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

// Today in Israel, whatever clock the reader's machine keeps.
export const israelToday = (now = Date.now()) => {
  const parts = Object.fromEntries(ISRAEL_DAY.formatToParts(now).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
};

// "16:37". A time is shown to the minute, and rounded the careful way: up for
// one that something may only be done after (`roundUp`), down for one it must
// be done by.
export const formatZman = (at, roundUp = false) =>
  ISRAEL_CLOCK.format((roundUp ? Math.ceil(at / MINUTE) : Math.floor(at / MINUTE)) * MINUTE);

// From a height the horizon is lower, by the angle between the level and the
// line that grazes the earth.
const EARTH_RADIUS_KM = 6356.9;
const dipOf = (metres) => (Math.acos(EARTH_RADIUS_KM / (EARTH_RADIUS_KM + metres / 1000)) * 180) / Math.PI;
const horizonOf = (city, method) => (byLuach(method) ? HORIZON + dipOf(city.height) : HORIZON);

// How many minutes before sunset Shabbat and yom tov candles are lit.
export const candleMinutes = (city, method) => {
  if (!byLuach(method)) return city.candles;
  return city.id === "jerusalem" ? 40 : 20;
};

const sunrise = (iso, city, method) => sunCrossing(iso, city, horizonOf(city, method), true);
export const sunset = (iso, city, method) => sunCrossing(iso, city, horizonOf(city, method), false);

// Everything about the day `iso` that depends on the method.
const reckon = (iso, city, method) => {
  const rise = sunrise(iso, city, method);
  const set = sunset(iso, city, method);
  const hour = (set - rise) / 12; // the Gra's seasonal hour
  const at = (hours) => rise + hours * hour;
  // The middle of the night that follows the day: half-way from its sunset to
  // the next sunrise. (Midday is the same of the day itself, its sixth hour.)
  const midnight = (set + sunrise(addDays(iso, 1), city, method)) / 2;
  const common = { rise, set, at, midnight, minchaKetana: at(9.5) };

  if (byLuach(method)) {
    const minute = hour / 60;
    const alot72 = rise - 72 * minute;
    const rabbenuTam = set + 72 * minute;
    const tzeit = set + 13.5 * minute;
    return {
      ...common,
      alot90: rise - 90 * minute,
      alot72,
      misheyakir: rise - 66 * minute,
      magenAvraham: [alot72, rabbenuTam],
      minchaGedola: at(6) + Math.max(30 * MINUTE, hour / 2),
      plag: tzeit - 1.25 * hour,
      tzeit,
      rabbenuTam,
      fastBegins: alot72,
      fastEnds: set + 20 * MINUTE,
      restEnds: set + 30 * MINUTE,
    };
  }
  const alot72 = sunCrossing(iso, city, 16.1, true);
  const alot90 = sunCrossing(iso, city, 19.75, true);
  const tzeit = sunCrossing(iso, city, 7.083, false);
  return {
    ...common,
    alot90,
    alot72,
    misheyakir: sunCrossing(iso, city, 11.5, true),
    magenAvraham: [alot72, sunCrossing(iso, city, 16.1, false)],
    minchaGedola: at(6.5),
    plag: at(10.75),
    tzeit,
    rabbenuTam: set + 72 * MINUTE,
    fastBegins: alot90,
    fastEnds: tzeit,
    restEnds: sunCrossing(iso, city, 8.5, false),
  };
};

// The day's times in order: [{ id, at, roundUp }].
export const zmanimFor = (iso, city, method) => {
  const day = reckon(iso, city, method);
  const [mgaFrom, mgaTo] = day.magenAvraham;
  const magenAvraham = (hours) => mgaFrom + (hours * (mgaTo - mgaFrom)) / 12;
  return [
    { id: "alot90", at: day.alot90 },
    { id: "alot72", at: day.alot72 },
    { id: "misheyakir", at: day.misheyakir, roundUp: true },
    { id: "sunrise", at: day.rise, roundUp: true },
    { id: "shemaMga", at: magenAvraham(3) },
    { id: "shemaGra", at: day.at(3) },
    { id: "tefilaMga", at: magenAvraham(4) },
    { id: "tefilaGra", at: day.at(4) },
    { id: "chatzot", at: day.at(6) },
    { id: "minchaGedola", at: day.minchaGedola, roundUp: true },
    { id: "minchaKetana", at: day.minchaKetana, roundUp: true },
    { id: "plag", at: day.plag, roundUp: true },
    { id: "sunset", at: day.set },
    { id: "tzeit", at: day.tzeit, roundUp: true },
    { id: "rabbenuTam", at: day.rabbenuTam, roundUp: true },
    { id: "chatzotLayla", at: day.midnight },
  ];
};

const isRest = (iso) => isShabbat(iso) || isYomTov(iso);

// What begins or ends on `iso`: [{ id, at, roundUp }], in order. `byDawn` marks
// a fast that begins at dawn rather than the evening before.
//   candles       Shabbat or yom tov comes in, before sunset
//   candlesNight  yom tov that follows Shabbat or another holy day: its candles
//                 are lit only once that one has gone out, from a flame
//                 already burning
//   restEnds, restEndsRabbenuTam
//   fastBegins, fastEnds — but Yom Kippur's fast is the day's own entry and exit
export const boundariesOn = (iso, city, method) => {
  const tomorrow = addDays(iso, 1);
  const rest = isRest(iso);
  const restTomorrow = isRest(tomorrow);
  const fastOn = (day, only) => holidaysOn(day).some((h) => h.kind === "fast" && (h.code === "tishaBAv") === only);
  const day = reckon(iso, city, method);
  const list = [];
  if (fastOn(iso, false)) {
    list.push({ id: "fastBegins", at: day.fastBegins, byDawn: true });
    // 10 Tevet can fall on a Friday; it still ends at nightfall, after Shabbat
    // has come in.
    list.push({ id: "fastEnds", at: day.fastEnds, roundUp: true });
  }
  if (fastOn(iso, true)) list.push({ id: "fastEnds", at: day.fastEnds, roundUp: true });
  if (fastOn(tomorrow, true)) list.push({ id: "fastBegins", at: day.set });

  if (restTomorrow && (!rest || isShabbat(tomorrow))) {
    list.push({ id: "candles", at: day.set - candleMinutes(city, method) * MINUTE });
  } else if (restTomorrow) {
    list.push({ id: "candlesNight", at: day.restEnds, roundUp: true });
  } else if (rest) {
    list.push({ id: "restEnds", at: day.restEnds, roundUp: true });
    list.push({ id: "restEndsRabbenuTam", at: day.rabbenuTam, roundUp: true });
  }
  return list.sort((a, b) => a.at - b.at);
};

// The Shabbat of the week `iso` is in (itself, on Shabbat): when it comes in,
// when it goes out, and when by Rabbenu Tam. Next to a holiday it is the whole
// stretch of holy days: in on the eve of the first, out at the end of the last.
export const shabbatOf = (iso, city, method) => {
  const shabbat = addDays(iso, 6 - weekdayOf(iso));
  let eve = addDays(shabbat, -1);
  while (isRest(eve)) eve = addDays(eve, -1);
  let last = shabbat;
  while (isRest(addDays(last, 1))) last = addDays(last, 1);
  const timeOf = (day, id) => boundariesOn(day, city, method).find((b) => b.id === id);
  return {
    shabbat,
    eve,
    last,
    begins: timeOf(eve, "candles"),
    ends: timeOf(last, "restEnds"),
    endsRabbenuTam: timeOf(last, "restEndsRabbenuTam"),
  };
};
