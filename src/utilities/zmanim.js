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
  // Every other city the luach publishes (karvenu.co.il/zmanim, 92 in all),
  // fitted to its tables for 21.12.2026.
  { id: "evenYehuda", lat: 32.2700, lng: 34.8870, candles: 20, height: 70 },
  { id: "ofakim", lat: 31.3140, lng: 34.6200, candles: 20, height: 160 },
  { id: "orYehuda", lat: 32.0290, lng: 34.8560, candles: 20, height: 30 },
  { id: "orAkiva", lat: 32.5080, lng: 34.9200, candles: 20, height: 10 },
  { id: "alonShvut", lat: 31.6550, lng: 35.1300, candles: 20, height: 860 },
  { id: "elad", lat: 32.0520, lng: 34.9510, candles: 20, height: 210 },
  { id: "elkana", lat: 32.1100, lng: 35.0330, candles: 20, height: 230 },
  { id: "efrat", lat: 31.6530, lng: 35.1500, candles: 20, height: 860 },
  { id: "ariel", lat: 32.1060, lng: 35.1870, candles: 20, height: 570 },
  { id: "ashkelon", lat: 31.6690, lng: 34.5715, candles: 20, height: 40 },
  { id: "beerYaakov", lat: 31.9420, lng: 34.8340, candles: 20, height: 100 },
  { id: "beitEl", lat: 31.9440, lng: 35.2240, candles: 20, height: 930 },
  { id: "beitShean", lat: 32.4970, lng: 35.4960, candles: 20, height: 0 },
  { id: "beitarIllit", lat: 31.6960, lng: 35.1150, candles: 20, height: 900 },
  { id: "batYam", lat: 32.0170, lng: 34.7500, candles: 20, height: 60 },
  { id: "givatZeev", lat: 31.8600, lng: 35.1700, candles: 20, height: 690 },
  { id: "givatayim", lat: 32.0700, lng: 34.8120, candles: 20, height: 80 },
  { id: "gedera", lat: 31.8140, lng: 34.7790, candles: 20, height: 60 },
  { id: "ganYavne", lat: 31.7870, lng: 34.7060, candles: 20, height: 60 },
  { id: "dimona", lat: 31.0700, lng: 35.0330, candles: 20, height: 590 },
  { id: "hodHasharon", lat: 32.1500, lng: 34.8880, candles: 20, height: 50 },
  { id: "herzliya", lat: 32.1630, lng: 34.8440, candles: 20, height: 50 },
  { id: "zichronYaakov", lat: 32.5700, lng: 34.9530, candles: 20, height: 170 },
  { id: "hadera", lat: 32.4340, lng: 34.9190, candles: 20, height: 30 },
  { id: "holon", lat: 32.0110, lng: 34.7750, candles: 20, height: 60 },
  { id: "hatzor", lat: 32.9810, lng: 35.5420, candles: 20, height: 350 },
  { id: "tiratCarmel", lat: 32.7600, lng: 34.9720, candles: 20, height: 50 },
  { id: "yavne", lat: 31.8780, lng: 34.7390, candles: 20, height: 40 },
  { id: "yehud", lat: 32.0330, lng: 34.8900, candles: 20, height: 70 },
  { id: "yokneam", lat: 32.6590, lng: 35.1100, candles: 20, height: 200 },
  { id: "yeruham", lat: 30.9870, lng: 34.9290, candles: 20, height: 530 },
  { id: "kochavYaakov", lat: 31.8810, lng: 35.2430, candles: 20, height: 880 },
  { id: "kfarChabad", lat: 31.9880, lng: 34.8520, candles: 20, height: 20 },
  { id: "kfarSaba", lat: 32.1750, lng: 34.9070, candles: 20, height: 50 },
  { id: "karmiel", lat: 32.9190, lng: 35.2950, candles: 20, height: 230 },
  { id: "lod", lat: 31.9510, lng: 34.8950, candles: 20, height: 100 },
  { id: "migdalHaemek", lat: 32.6750, lng: 35.2400, candles: 20, height: 210 },
  { id: "modiinIllit", lat: 31.9330, lng: 35.0420, candles: 20, height: 340 },
  { id: "mazkeretBatya", lat: 31.8530, lng: 34.8460, candles: 20, height: 70 },
  { id: "maaleAdumim", lat: 31.7770, lng: 35.2980, candles: 20, height: 640 },
  { id: "maalot", lat: 33.0160, lng: 35.2730, candles: 20, height: 490 },
  { id: "mitzpeRamon", lat: 30.6100, lng: 34.8010, candles: 20, height: 890 },
  { id: "nahariya", lat: 33.0060, lng: 35.0940, candles: 20, height: 20 },
  { id: "nofHagalil", lat: 32.7070, lng: 35.3240, candles: 20, height: 430 },
  { id: "nessZiona", lat: 31.9300, lng: 34.7980, candles: 20, height: 50 },
  { id: "netivot", lat: 31.4230, lng: 34.5880, candles: 20, height: 130 },
  { id: "akko", lat: 32.9270, lng: 35.0830, candles: 20, height: 10 },
  { id: "emanuel", lat: 32.1610, lng: 35.1350, candles: 20, height: 350 },
  { id: "afula", lat: 32.6080, lng: 35.2890, candles: 20, height: 60 },
  { id: "ofra", lat: 31.9560, lng: 35.2620, candles: 20, height: 940 },
  { id: "arad", lat: 31.2590, lng: 35.2130, candles: 20, height: 720 },
  { id: "pardesHana", lat: 32.4720, lng: 34.9700, candles: 20, height: 70 },
  { id: "kedumim", lat: 32.2130, lng: 35.1580, candles: 20, height: 380 },
  { id: "komemiyut", lat: 31.6260, lng: 34.7700, candles: 20, height: 70 },
  { id: "katzrin", lat: 32.9930, lng: 35.6920, candles: 20, height: 360 },
  { id: "kiryatOno", lat: 32.0630, lng: 34.8550, candles: 20, height: 30 },
  { id: "kiryatArba", lat: 31.5330, lng: 35.1220, candles: 20, height: 1130 },
  { id: "kiryatAta", lat: 32.8060, lng: 35.1060, candles: 20, height: 60 },
  { id: "kiryatBialik", lat: 32.8270, lng: 35.0860, candles: 20, height: 30 },
  { id: "kiryatGat", lat: 31.6100, lng: 34.7640, candles: 20, height: 200 },
  { id: "kiryatTivon", lat: 32.7180, lng: 35.1260, candles: 20, height: 230 },
  { id: "kiryatYam", lat: 32.8490, lng: 35.0690, candles: 20, height: 10 },
  { id: "kiryatYearim", lat: 31.8040, lng: 35.1030, candles: 20, height: 650 },
  { id: "kiryatMotzkin", lat: 32.8370, lng: 35.0770, candles: 20, height: 10 },
  { id: "kiryatMalachi", lat: 31.7310, lng: 34.7460, candles: 20, height: 100 },
  { id: "kiryatEkron", lat: 31.8590, lng: 34.8200, candles: 20, height: 80 },
  { id: "kiryatShmona", lat: 33.2070, lng: 35.5700, candles: 20, height: 180 },
  { id: "karneiShomron", lat: 32.1730, lng: 35.0960, candles: 20, height: 360 },
  { id: "roshHaayin", lat: 32.0950, lng: 34.9570, candles: 20, height: 80 },
  { id: "roshPina", lat: 32.9690, lng: 35.5420, candles: 20, height: 460 },
  { id: "rishonLezion", lat: 31.9640, lng: 34.8040, candles: 20, height: 50 },
  { id: "rehovot", lat: 31.8940, lng: 34.8110, candles: 20, height: 80 },
  { id: "rechasim", lat: 32.7490, lng: 35.0990, candles: 20, height: 90 },
  { id: "ramla", lat: 31.9290, lng: 34.8660, candles: 20, height: 90 },
  { id: "ramatGan", lat: 32.0820, lng: 34.8140, candles: 20, height: 40 },
  { id: "raanana", lat: 32.1840, lng: 34.8710, candles: 20, height: 60 },
  { id: "sderot", lat: 31.5250, lng: 34.5960, candles: 20, height: 100 },
  { id: "shoham", lat: 31.9990, lng: 34.9460, candles: 20, height: 60 },
  { id: "shilo", lat: 32.0530, lng: 35.2900, candles: 20, height: 680 },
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
