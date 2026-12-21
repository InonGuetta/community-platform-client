// The portion read on a Shabbat, as it is read in Israel or, for a city abroad
// (`diaspora`), as it is read there. Ids only: the calendar page words them
// (calendar.json → parashot.<id>).
//
// Nothing is looked up in a table of year types. The portions from Bereshit to
// Masei fill the Shabbatot between Simchat Torah and the fast of 9 Av; when
// there are fewer Shabbatot than portions, pairs are read together, and which
// pairs follows from how many are missing.

import { addDays, addHebrewMonths, hebrewMonthStart, hebrewParts } from "./hebrewCalendar";
import { holidaysOn, isShabbat, weekdayOf } from "./jewishHolidays";

const TO_MASEI = [
  "bereshit", "noach", "lechLecha", "vayera", "chayeiSarah", "toldot", "vayetzei", "vayishlach", "vayeshev", "miketz", "vayigash", "vayechi",
  "shemot", "vaera", "bo", "beshalach", "yitro", "mishpatim", "terumah", "tetzaveh", "kiTisa", "vayakhel", "pekudei",
  "vayikra", "tzav", "shemini", "tazria", "metzora", "achareiMot", "kedoshim", "emor", "behar", "bechukotai",
  "bamidbar", "naso", "behaalotcha", "shelach", "korach", "chukat", "balak", "pinchas", "matot", "masei",
];
// Devarim is the Shabbat of or before 9 Av, and Nitzavim the last of the year:
// always eight.
const FROM_DEVARIM = ["devarim", "vaetchanan", "eikev", "reeh", "shoftim", "kiTeitzei", "kiTavo", "nitzavim"];

export const PARASHOT = [...TO_MASEI, ...FROM_DEVARIM, "vayelech", "haazinu"];

const THURSDAY = 4;
const SATURDAY = 6;

// The first of each pair read together, for `missing` Shabbatot. A leap year
// lacks one at most (Matot-Masei). A common year lacks four or five; with four,
// Behar and Bechukotai part when Pesach begins on Shabbat, and otherwise
// Vayakhel and Pekudei do.
const pairsFor = (missing, pesachOnShabbat) => {
  if (missing <= 1) return missing === 1 ? ["matot"] : [];
  const pairs = ["tazria", "achareiMot", "matot"];
  if (missing === 5 || !pesachOnShabbat) pairs.push("behar");
  if (missing === 5 || pesachOnShabbat) pairs.push("vayakhel");
  return pairs;
};

// A festival's own reading takes the Shabbat it falls on — abroad also the
// second days of Pesach and Shavuot.
const DISPLACING = new Set(["pesach", "cholHamoedPesach", "pesach7", "shavuot", "pesach2", "pesach8", "shavuot2"]);

// { iso: [id] or [id, id] } for every Shabbat from Bereshit to the end of the
// Hebrew year that `iso` is in.
//
// Abroad a Shabbat on the last day of Pesach or the second of Shavuot is a
// festival's, so the year has one Shabbat fewer, and abroad falls a portion
// behind Israel until it joins two that Israel reads apart. After Pesach the
// count chooses them as it does in Israel (Behar-Bechukotai, or in a leap year
// Matot-Masei); after Shavuot it is Chukat-Balak.
const scheduleOf = (iso, diaspora) => {
  let newYear = hebrewMonthStart(iso);
  while (hebrewParts(newYear).month !== "Tishri") newYear = addHebrewMonths(newYear, -1);
  let nextNewYear = addHebrewMonths(newYear, 12);
  if (hebrewParts(nextNewYear).month !== "Tishri") nextNewYear = addHebrewMonths(nextNewYear, 1);

  const shabbatot = [];
  let pesachOnShabbat = false;
  let shavuotOnShabbat = false;
  // From the day after Simchat Torah, 23 Tishrei.
  let day = addDays(newYear, 22);
  day = addDays(day, SATURDAY - weekdayOf(day));
  for (; day < nextNewYear; day = addDays(day, 7)) {
    const codes = holidaysOn(day, diaspora).map((h) => h.code);
    if (codes.includes("pesach")) pesachOnShabbat = true;
    if (codes.includes("shavuot2")) shavuotOnShabbat = true;
    if (!codes.some((code) => DISPLACING.has(code))) shabbatot.push(day);
  }

  const missing = TO_MASEI.length + FROM_DEVARIM.length - shabbatot.length;
  const joined = shavuotOnShabbat ? [...pairsFor(missing - 1, pesachOnShabbat), "chukat"] : pairsFor(missing, pesachOnShabbat);
  const readings = [];
  for (let i = 0; i < TO_MASEI.length; i += 1) {
    if (joined.includes(TO_MASEI[i])) readings.push([TO_MASEI[i], TO_MASEI[(i += 1)]]);
    else readings.push([TO_MASEI[i]]);
  }
  readings.push(...FROM_DEVARIM.map((id) => [id]));
  // Vayelech waits for the Shabbat after Rosh Hashanah only when there are two
  // before Sukkot to fill.
  if ([THURSDAY, SATURDAY].includes(weekdayOf(nextNewYear))) readings.at(-1).push("vayelech");
  return Object.fromEntries(shabbatot.map((shabbat, i) => [shabbat, readings[i]]));
};

const schedules = new Map();

// The portion of the Shabbat `iso`: one id, or two read together; [] on any
// other day and on a Shabbat whose reading is a festival's. `diaspora`: as
// read abroad.
export const parashaOn = (iso, diaspora = false) => {
  if (!isShabbat(iso)) return [];
  const { day, month, year } = hebrewParts(iso);
  if (month === "Tishri" && day <= 22) {
    // Between Rosh Hashanah and Sukkot a Shabbat can be 3, 5, 6, 8, 10 (Yom
    // Kippur), 12 or 13 Tishrei; on the 5th and 6th another follows before Sukkot.
    if (day === 5 || day === 6) return ["vayelech"];
    return [3, 8, 12, 13].includes(day) ? ["haazinu"] : [];
  }
  const key = `${year}${diaspora ? " abroad" : ""}`;
  if (!schedules.has(key)) schedules.set(key, scheduleOf(iso, diaspora));
  return schedules.get(key)[iso] ?? [];
};
