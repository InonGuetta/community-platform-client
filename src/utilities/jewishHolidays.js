// The holidays, fasts and special days of a date, as kept in Israel (one day of
// yom tov, Rosh Hashanah excepted) or, for a city abroad (`diaspora`), as kept
// there: a second day of each yom tov — Sukkot, Shemini Atzeret (whose second
// day is Simchat Torah), the first and last of Pesach, Shavuot — and Chol
// HaMoed a day shorter. Codes only: the calendar page words them
// (locales/<lng>/calendar.json → holidays.<code>).
//
// Dates move off Shabbat as the calendar moves them — a fast to Sunday, the
// Fast of Esther back to Thursday, the national days by the Knesset's rules —
// so each rule asks the weekday as well as the Hebrew date.

import { dateOf } from "./calendar";
import { addDays, hebrewParts } from "./hebrewCalendar";

const FRIDAY = 5;
export const SATURDAY = 6;

// 0 (Sunday) … 6 (Saturday).
export const weekdayOf = (iso) => dateOf(iso).getDay();

// The Shabbat of the week `iso` is in: itself, on Shabbat.
export const shabbatOnOrAfter = (iso) => addDays(iso, SATURDAY - weekdayOf(iso));

// How a day is drawn and what it implies:
//   yomTov   work is forbidden — it has an entry and an exit, like Shabbat
//   eve      the day before one
//   fast     has a start and an end
//   holiday  Chol HaMoed, Chanukah, Purim and the lesser days
//   national the State's days
//   roshChodesh
const KINDS = {
  roshHashana1: "yomTov", roshHashana2: "yomTov", yomKippur: "yomTov", sukkot: "yomTov",
  shminiAtzeret: "yomTov", pesach: "yomTov", pesach7: "yomTov", shavuot: "yomTov",
  sukkot2: "yomTov", shminiAtzeretDiaspora: "yomTov", simchatTorah: "yomTov", pesach2: "yomTov", pesach8: "yomTov", shavuot2: "yomTov",
  erevRoshHashana: "eve", erevYomKippur: "eve", erevSukkot: "eve", erevPesach: "eve", erevShavuot: "eve",
  tzomGedaliah: "fast", asaraBTevet: "fast", taanitEsther: "fast", shivaAsarBTammuz: "fast", tishaBAv: "fast",
  yomHaShoah: "national", yomHaZikaron: "national", yomHaAtzmaut: "national", yomYerushalayim: "national",
  roshChodesh: "roshChodesh",
};
const kindOf = (code) => KINDS[code] ?? "holiday";

// The days whose date never moves: "month day" → code (abroad, DIASPORA first). Intl's English names
// are the months' identities, as in hebrewCalendar.js.
const FIXED = {
  "Elul 29": "erevRoshHashana",
  "Tishri 1": "roshHashana1",
  "Tishri 2": "roshHashana2",
  "Tishri 9": "erevYomKippur",
  "Tishri 10": "yomKippur",
  "Tishri 14": "erevSukkot",
  "Tishri 15": "sukkot",
  "Tishri 21": "hoshanaRaba",
  "Tishri 22": "shminiAtzeret",
  "Tevet 10": "asaraBTevet",
  "Shevat 15": "tuBiShvat",
  "Adar I 14": "purimKatan",
  "Nisan 14": "erevPesach",
  "Nisan 15": "pesach",
  "Nisan 21": "pesach7",
  "Iyar 14": "pesachSheni",
  "Iyar 18": "lagBaOmer",
  "Iyar 28": "yomYerushalayim",
  "Sivan 5": "erevShavuot",
  "Sivan 6": "shavuot",
  "Av 15": "tuBAv",
};
const DIASPORA = {
  "Tishri 16": "sukkot2",
  "Tishri 22": "shminiAtzeretDiaspora",
  "Tishri 23": "simchatTorah",
  "Nisan 16": "pesach2",
  "Nisan 22": "pesach8",
  "Sivan 7": "shavuot2",
};

// A fast on `day`, kept a day later when that day is Shabbat.
const fastOn = (day, date, weekday) => (date === day && weekday !== SATURDAY) || (date === day + 1 && weekday === 0);

// Independence Day is 5 Iyar, moved so that neither it nor Memorial Day, the
// day before it, touches Shabbat: from Friday or Shabbat back to Thursday, and
// from Monday on to Tuesday.
const isIndependenceDay = (day, weekday) =>
  (day === 5 && (weekday === 2 || weekday === 3 || weekday === 4)) ||
  ((day === 3 || day === 4) && weekday === 4) ||
  (day === 6 && weekday === 2);

// Holocaust Day is 27 Nisan, moved from Friday back to Thursday and from Sunday
// on to Monday.
const isHolocaustDay = (day, weekday) =>
  (day === 27 && weekday !== FRIDAY && weekday !== 0) || (day === 26 && weekday === 4) || (day === 28 && weekday === 1);

// Chanukah is eight days from 25 Kislev, whose month has 29 or 30.
const chanukahDay = (iso, { day, month }) => {
  if (month === "Kislev" && day >= 25) return day - 24;
  if (month !== "Tevet" || day > 3) return 0;
  const nth = day + hebrewParts(addDays(iso, -day)).day - 24;
  return nth <= 8 ? nth : 0;
};

// What falls on `iso`, the weightiest first: [{ code, kind, day? }] — `day`
// is which day of Chanukah. `diaspora`: as kept abroad.
export const holidaysOn = (iso, diaspora = false) => {
  const parts = hebrewParts(iso);
  const { day, month } = parts;
  const weekday = weekdayOf(iso);
  const codes = [];
  const fixed = (diaspora && DIASPORA[`${month} ${day}`]) || FIXED[`${month} ${day}`];
  if (fixed) codes.push(fixed);

  if (month === "Tishri") {
    if (fastOn(3, day, weekday)) codes.push("tzomGedaliah");
    if (day >= (diaspora ? 17 : 16) && day <= 20) codes.push("cholHamoedSukkot");
  }
  // The Adar of Purim: the only one, or the second of two.
  if (month === "Adar" || month === "Adar II") {
    if ((day === 13 && weekday !== SATURDAY) || (day === 11 && weekday === 4)) codes.push("taanitEsther");
    if (day === 14) codes.push("purim");
    if (day === 15) codes.push("shushanPurim");
  }
  if (month === "Nisan") {
    if (day >= (diaspora ? 17 : 16) && day <= 20) codes.push("cholHamoedPesach");
    if (isHolocaustDay(day, weekday)) codes.push("yomHaShoah");
  }
  if (month === "Iyar") {
    if (isIndependenceDay(day, weekday)) codes.push("yomHaAtzmaut");
    if (isIndependenceDay(day + 1, (weekday + 1) % 7)) codes.push("yomHaZikaron");
  }
  if (month === "Tamuz" && fastOn(17, day, weekday)) codes.push("shivaAsarBTammuz");
  if (month === "Av" && fastOn(9, day, weekday)) codes.push("tishaBAv");

  const list = codes.map((code) => ({ code, kind: kindOf(code) }));
  const nth = chanukahDay(iso, parts);
  if (nth) list.push({ code: "chanukah", kind: "holiday", day: nth });
  if (day === 30 || (day === 1 && month !== "Tishri")) list.push({ code: "roshChodesh", kind: "roshChodesh" });
  return list;
};

export const isShabbat = (iso) => weekdayOf(iso) === SATURDAY;
export const isYomTov = (iso, diaspora = false) => holidaysOn(iso, diaspora).some((h) => h.kind === "yomTov");
