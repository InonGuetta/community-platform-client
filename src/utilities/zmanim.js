// The halachic times of a day in a city in Israel, and when Shabbat, a holiday
// and a fast begin and end. Every time is an instant; formatZman words it on
// Israel's clock.
//
// The opinions followed, each said to the reader beside its time
// (calendar.json → zmanim.notes):
//   dawn twice, the 72 minutes' and the 90's, by the method the reader picks
//   (DAWN_METHODS); a fast begins by the earlier · talit 11.5° · nightfall
//   7.083° (three medium stars), and 8.5° (three small stars) for the end of
//   Shabbat and yom tov · Rabbenu Tam 72 minutes after sunset · the Gra's
//   hours from sunrise to sunset, the Magen Avraham's from the 72 minutes'
//   dawn to as long after sunset, by the same method.
// The place is at sea level (solarTimes.js).

import { addDays } from "./hebrewCalendar";
import { holidaysOn, isShabbat, isYomTov, weekdayOf } from "./jewishHolidays";
import { HORIZON, sunCrossing } from "./solarTimes";

const MINUTE = 60_000;
const RABBENU_TAM = 72 * MINUTE;

// How dawn, and the Magen Avraham's day that begins at it, are reckoned — the
// reader's choice (the owner, 2026-12-20). Nothing else depends on it: the
// Gra's times, sunrise and sunset are the same under both.
//   degrees   "לוח ארץ ישראל": where the sun stands below the horizon, 16.1° for
//             the 72 minutes' dawn and 19.75° for the 90's; the Magen Avraham's
//             day runs from 16.1° before sunrise to 16.1° after sunset
//   zmaniyot  "לוח אור החיים": seasonal minutes, a twelfth of the Gra's hour,
//             so 72 of them are a tenth of the day from sunrise to sunset and
//             90 an eighth; the Magen Avraham's day runs from a tenth of it
//             before sunrise to a tenth after sunset
// The first is the default. The names are calendar.json → methods.<id>.
export const DAWN_METHODS = ["degrees", "zmaniyot"];
export const methodById = (id) => (DAWN_METHODS.includes(id) ? id : DAWN_METHODS[0]);

// `candles` is the local custom: how many minutes before sunset the candles are
// lit. The names are calendar.json → cities.<id>.
export const CITIES = [
  { id: "jerusalem", lat: 31.7683, lng: 35.2137, candles: 40 },
  { id: "telAviv", lat: 32.0853, lng: 34.7818, candles: 20 },
  { id: "haifa", lat: 32.794, lng: 34.9896, candles: 30 },
  { id: "bneiBrak", lat: 32.0849, lng: 34.8352, candles: 20 },
  { id: "petahTikva", lat: 32.084, lng: 34.8878, candles: 40 },
  { id: "beerSheva", lat: 31.253, lng: 34.7915, candles: 20 },
  { id: "ashdod", lat: 31.8044, lng: 34.6553, candles: 20 },
  { id: "netanya", lat: 32.3215, lng: 34.8532, candles: 20 },
  { id: "beitShemesh", lat: 31.747, lng: 34.9881, candles: 20 },
  { id: "modiin", lat: 31.8969, lng: 35.0104, candles: 20 },
  { id: "tiberias", lat: 32.7959, lng: 35.531, candles: 20 },
  { id: "safed", lat: 32.9646, lng: 35.496, candles: 20 },
  { id: "eilat", lat: 29.5577, lng: 34.9519, candles: 20 },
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

const sunrise = (iso, city) => sunCrossing(iso, city, HORIZON, true);
export const sunset = (iso, city) => sunCrossing(iso, city, HORIZON, false);
const nightfall = (iso, city) => sunCrossing(iso, city, 7.083, false);
const shabbatEnd = (iso, city) => sunCrossing(iso, city, 8.5, false);

// The middle of the night that follows the day: half-way from its sunset to the
// next sunrise. (Midday is the same of the day itself, its sixth hour.)
const midnight = (iso, city) => (sunset(iso, city) + sunrise(addDays(iso, 1), city)) / 2;

// Dawn by `method`, the 90's and the 72's, and the evening that ends the Magen
// Avraham's day: { alot90, alot72, dayEnds }.
const dawnOf = (iso, city, method) => {
  if (methodById(method) === "zmaniyot") {
    const rise = sunrise(iso, city);
    const set = sunset(iso, city);
    const day = set - rise;
    return { alot90: rise - day / 8, alot72: rise - day / 10, dayEnds: set + day / 10 };
  }
  return {
    alot90: sunCrossing(iso, city, 19.75, true),
    alot72: sunCrossing(iso, city, 16.1, true),
    dayEnds: sunCrossing(iso, city, 16.1, false),
  };
};

// The day's times in order: [{ id, at, roundUp }].
export const zmanimFor = (iso, city, method) => {
  const rise = sunrise(iso, city);
  const set = sunset(iso, city);
  const { alot90, alot72, dayEnds } = dawnOf(iso, city, method);
  const gra = (hours) => rise + (hours * (set - rise)) / 12;
  const magenAvraham = (hours) => alot72 + (hours * (dayEnds - alot72)) / 12;
  return [
    { id: "alot90", at: alot90 },
    { id: "alot72", at: alot72 },
    { id: "misheyakir", at: sunCrossing(iso, city, 11.5, true), roundUp: true },
    { id: "sunrise", at: rise, roundUp: true },
    { id: "shemaMga", at: magenAvraham(3) },
    { id: "shemaGra", at: gra(3) },
    { id: "tefilaMga", at: magenAvraham(4) },
    { id: "tefilaGra", at: gra(4) },
    { id: "chatzot", at: gra(6) },
    { id: "minchaGedola", at: gra(6.5), roundUp: true },
    { id: "minchaKetana", at: gra(9.5), roundUp: true },
    { id: "plag", at: gra(10.75), roundUp: true },
    { id: "sunset", at: set },
    { id: "tzeit", at: nightfall(iso, city), roundUp: true },
    { id: "rabbenuTam", at: set + RABBENU_TAM, roundUp: true },
    { id: "chatzotLayla", at: midnight(iso, city) },
  ];
};

const isRest = (iso) => isShabbat(iso) || isYomTov(iso);

// What begins or ends on `iso`: [{ id, at, roundUp }], in order. `byDawn` marks
// a fast that begins at dawn rather than the evening before.
//   candles       Shabbat or yom tov comes in, before sunset
//   candlesNight  yom tov that follows Shabbat or another holy day: its candles
//                 are lit only after nightfall, from a flame already burning
//   restEnds, restEndsRabbenuTam
//   fastBegins, fastEnds — but Yom Kippur's fast is the day's own entry and exit
export const boundariesOn = (iso, city, method) => {
  const tomorrow = addDays(iso, 1);
  const rest = isRest(iso);
  const restTomorrow = isRest(tomorrow);
  const fastOn = (day, only) => holidaysOn(day).some((h) => h.kind === "fast" && (h.code === "tishaBAv") === only);
  const list = [];
  if (fastOn(iso, false)) {
    list.push({ id: "fastBegins", at: dawnOf(iso, city, method).alot90, byDawn: true });
    // 10 Tevet can fall on a Friday; it still ends at nightfall, after Shabbat
    // has come in.
    list.push({ id: "fastEnds", at: nightfall(iso, city), roundUp: true });
  }
  if (fastOn(iso, true)) list.push({ id: "fastEnds", at: nightfall(iso, city), roundUp: true });
  if (fastOn(tomorrow, true)) list.push({ id: "fastBegins", at: sunset(iso, city) });

  if (restTomorrow && (!rest || isShabbat(tomorrow))) {
    list.push({ id: "candles", at: sunset(iso, city) - city.candles * MINUTE });
  } else if (restTomorrow) {
    list.push({ id: "candlesNight", at: shabbatEnd(iso, city), roundUp: true });
  } else if (rest) {
    list.push({ id: "restEnds", at: shabbatEnd(iso, city), roundUp: true });
    list.push({ id: "restEndsRabbenuTam", at: sunset(iso, city) + RABBENU_TAM, roundUp: true });
  }
  return list.sort((a, b) => a.at - b.at);
};

// The Shabbat of the week `iso` is in (itself, on Shabbat): when it comes in,
// when it goes out, and when by Rabbenu Tam. Next to a holiday it is the whole
// stretch of holy days: in on the eve of the first, out at the end of the last.
export const shabbatOf = (iso, city) => {
  const shabbat = addDays(iso, 6 - weekdayOf(iso));
  let eve = addDays(shabbat, -1);
  while (isRest(eve)) eve = addDays(eve, -1);
  let last = shabbat;
  while (isRest(addDays(last, 1))) last = addDays(last, 1);
  const timeOf = (day, id) => boundariesOn(day, city).find((b) => b.id === id);
  return {
    shabbat,
    eve,
    last,
    begins: timeOf(eve, "candles"),
    ends: timeOf(last, "restEnds"),
    endsRabbenuTam: timeOf(last, "restEndsRabbenuTam"),
  };
};
