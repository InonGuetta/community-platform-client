// What is learned on a date in the daily programs the calendar page shows (the
// owner's choice, 2026-12-27): Daf Yomi in the Bavli and the Yerushalmi, Daf
// HaYomi B'Halacha, Tehillim, and the two Rambam tracks. Codes and numbers only;
// the page words them (pages/calendar/studyText.js, locales/<lng>/study.json).
//
// Almost every program is a cycle: a list of units learned one a day from a
// known first day, over and over. The exceptions are Tehillim (the day of the
// Hebrew month) and Daf HaYomi B'Halacha (a published table, which ends:
// dafHalachaTable.js).

import { parseIso } from "./calendar";
import { DAF_HALACHA, DAF_HALACHA_START } from "./dafHalachaTable";
import { addDays, hebrewParts } from "./hebrewCalendar";
import { SATURDAY, weekdayOf } from "./jewishHolidays";

const FRIDAY = 5;

// Whole days from `from` to `to`; in UTC, where every day has 24 hours.
const daysBetween = (from, to) => {
  const [a, b] = [from, to].map((iso) => {
    const { year, month, day } = parseIso(iso);
    return Date.UTC(year, month - 1, day);
  });
  return Math.round((b - a) / 86_400_000);
};

// The unit the `n`th day falls in, of [[id, length], …] repeated for ever:
// { id, index } with index from 0.
const unitAt = (units, n) => {
  let left = n % units.reduce((sum, [, length]) => sum + length, 0);
  for (const [id, length] of units) {
    if (left < length) return { id, index: left };
    left -= length;
  }
  return null; // not reached
};

// ── Talmud ──────────────────────────────────────────────────────────────────

// [tractate, last daf]. The first daf is 2, but for the three printed
// as the continuation of Meilah.
const BAVLI = [
  ["berakhot", 64], ["shabbat", 157], ["eruvin", 105], ["pesachim", 121], ["shekalim", 22], ["yoma", 88],
  ["sukkah", 56], ["beitzah", 40], ["roshHashanah", 35], ["taanit", 31], ["megillah", 32], ["moedKatan", 29],
  ["chagigah", 27], ["yevamot", 122], ["ketubot", 112], ["nedarim", 91], ["nazir", 66], ["sotah", 49],
  ["gittin", 90], ["kiddushin", 82], ["bavaKamma", 119], ["bavaMetzia", 119], ["bavaBatra", 176],
  ["sanhedrin", 113], ["makkot", 24], ["shevuot", 49], ["avodahZarah", 76], ["horayot", 14], ["zevachim", 120],
  ["menachot", 110], ["chullin", 142], ["bekhorot", 61], ["arakhin", 34], ["temurah", 34], ["keritot", 28],
  ["meilah", 22], ["kinnim", 25], ["tamid", 33], ["middot", 37], ["niddah", 73],
];
const FIRST_DAF = { kinnim: 23, tamid: 26, middot: 34 };
const firstDaf = (id) => FIRST_DAF[id] ?? 2;

const DAF_UNITS = BAVLI.map(([id, last]) => [id, last - firstDaf(id) + 1]);
// The first seven cycles learned Shekalim in 12 days, by another edition's pages.
const OLD_DAF_UNITS = DAF_UNITS.map(([id, days]) => [id, id === "shekalim" ? 12 : days]);
const EIGHTH_CYCLE = "1975-06-24";

const dafYomi = (iso, n) => {
  const { id, index } = iso >= EIGHTH_CYCLE ? unitAt(DAF_UNITS, daysBetween(EIGHTH_CYCLE, iso)) : unitAt(OLD_DAF_UNITS, n);
  return { type: "daf", tractate: id, daf: firstDaf(id) + index };
};

// Pages of the Vilna edition; here the first page is 1.
const YERUSHALMI = [
  ["berakhot", 68], ["peah", 37], ["demai", 34], ["kilayim", 44], ["sheviit", 31], ["terumot", 59], ["maasrot", 26], ["maaserSheni", 33],
  ["challah", 28], ["orlah", 20], ["bikkurim", 13], ["shabbat", 92], ["eruvin", 65], ["pesachim", 71], ["beitzah", 22], ["roshHashanah", 22],
  ["yoma", 42], ["sukkah", 26], ["taanit", 26], ["shekalim", 33], ["megillah", 34], ["chagigah", 22], ["moedKatan", 19], ["yevamot", 85],
  ["ketubot", 72], ["sotah", 47], ["nedarim", 40], ["nazir", 47], ["gittin", 54], ["kiddushin", 48], ["bavaKamma", 44], ["bavaMetzia", 37],
  ["bavaBatra", 34], ["shevuot", 44], ["makkot", 9], ["sanhedrin", 57], ["avodahZarah", 37], ["horayot", 19], ["niddah", 13],
];

// The Yerushalmi rests on Yom Kippur and on the fast of 9 Av (Sunday the 10th
// when the 9th is Shabbat). How many such days came before `iso`, from an
// origin that cancels out between two dates: each Hebrew year has the two.
const restsBefore = (iso) => {
  const { day, month, year } = hebrewParts(iso);
  const fast = month === "Av" && weekdayOf(addDays(iso, 9 - day)) === SATURDAY ? 10 : 9;
  const pastYomKippur = month !== "Tishri" || day > 10;
  const pastFast = month === "Elul" || (month === "Av" && day > fast);
  return year * 2 + (pastYomKippur ? 1 : 0) + (pastFast ? 1 : 0);
};
const YERUSHALMI_START = "1980-02-02";
const yerushalmiYomi = (iso, n) => {
  if (restsBefore(addDays(iso, 1)) !== restsBefore(iso)) return { type: "none" };
  const { id, index } = unitAt(YERUSHALMI, n - (restsBefore(iso) - restsBefore(YERUSHALMI_START)));
  return { type: "daf", tractate: id, daf: index + 1 };
};

// ── Halacha ─────────────────────────────────────────────────────────────────

// "8:12" → { siman: 8, seif: 12 }; "16", a whole siman, has seif null.
const place = (text) => {
  const [siman, seif] = text.split(":").map(Number);
  return { siman, seif: seif ?? null };
};

// Five days a week; Friday and Shabbat go over them. null past the table's end.
const dafHalacha = (iso, n) => {
  const weekday = weekdayOf(iso);
  const text = DAF_HALACHA[Math.floor(n / 7) * 5 + Math.min(weekday, FRIDAY - 1)];
  if (!text) return null;
  if (weekday >= FRIDAY) return { type: "review" };
  const [from, to = from] = text.split("-").map(place);
  return { type: "halacha", from, to };
};

// The Mishneh Torah by its sections. The first four are the introduction and
// the lists of commandments, each in three parts.
const RAMBAM = [
  ["introduction", 3], ["positiveMitzvot", 3], ["negativeMitzvot", 3], ["contents", 3],
  ["yesodeiHatorah", 10], ["deot", 7], ["talmudTorah", 7], ["avodahZarah", 12], ["teshuvah", 10],
  ["keriatShema", 4], ["tefillah", 15], ["tefillin", 10], ["tzitzit", 3], ["berakhot", 11], ["milah", 3], ["sederTefillot", 4],
  ["shabbat", 30], ["eruvin", 8], ["shevitatAsor", 3], ["yomTov", 8], ["chametz", 9], ["shofar", 8], ["shekalim", 4],
  ["kiddushHachodesh", 19], ["taaniyot", 5], ["megillah", 4],
  ["ishut", 25], ["gerushin", 13], ["yibbum", 8], ["naarahBetulah", 3], ["sotah", 4],
  ["issureiBiah", 22], ["maakhalotAssurot", 17], ["shechitah", 14],
  ["shevuot", 12], ["nedarim", 13], ["nezirut", 10], ["arakhin", 8],
  ["kilayim", 10], ["mattenotAniyim", 10], ["terumot", 15], ["maaser", 14], ["maaserSheni", 11], ["bikkurim", 12], ["shemittah", 13],
  ["beitHabechirah", 8], ["kleiHamikdash", 10], ["biatHamikdash", 9], ["issureiMizbeach", 7], ["maasehHakorbanot", 19], ["temidin", 10],
  ["pesuleiHamukdashin", 19], ["avodatYomHakippurim", 5], ["meilah", 8],
  ["korbanPesach", 10], ["chagigah", 3], ["bekhorot", 8], ["shegagot", 15], ["mechusreiKapparah", 5], ["temurah", 4],
  ["tumatMet", 25], ["parahAdumah", 15], ["tumatTzaraat", 16], ["mishkavUmoshav", 13], ["avotHatumot", 20], ["tumatOkhalin", 16],
  ["kelim", 28], ["mikvaot", 11],
  ["nizkeiMamon", 14], ["geneivah", 9], ["gezeilah", 18], ["chovel", 8], ["rotzeach", 13],
  ["mekhirah", 30], ["zekhiyah", 12], ["shekhenim", 14], ["sheluchin", 10], ["avadim", 9],
  ["sekhirut", 13], ["sheelah", 8], ["malveh", 27], ["toen", 16], ["nachalot", 11],
  ["sanhedrin", 26], ["edut", 22], ["mamrim", 7], ["avel", 14], ["melakhim", 12],
];
export const RAMBAM_PARTS = new Set(["introduction", "positiveMitzvot", "negativeMitzvot", "contents"]);
// The two tracks divide two sections differently. One chapter a day: the last
// two of the order of prayers together, and the Haggadah, which follows Chametz
// uMatzah 8, on a day of its own. Three a day: the other way round.
const RAMBAM_3 = RAMBAM.map(([id, length]) => [id, { sederTefillot: 5, chametz: 8 }[id] ?? length]);
const RAMBAM_START = "1984-04-29";

const rambam1 = (iso, n) => {
  const { id, index } = unitAt(RAMBAM, n);
  if (id === "chametz" && index === 8) return { type: "rambam", parts: [{ section: id, haggadah: true }] };
  const chapter = index + 1;
  return { type: "rambam", parts: [{ section: id, from: chapter, to: id === "sederTefillot" && chapter === 4 ? 5 : chapter }] };
};

const rambam3 = (iso, n) => {
  const parts = [];
  for (let i = 3 * n; i < 3 * n + 3; i += 1) {
    const { id, index } = unitAt(RAMBAM_3, i);
    if (parts.at(-1)?.section === id) parts.at(-1).to = index + 1;
    else parts.push({ section: id, from: index + 1, to: index + 1 });
    if (id === "chametz" && index === 7) parts.push({ section: id, haggadah: true });
  }
  return { type: "rambam", parts };
};

// ── Tehillim ────────────────────────────────────────────────────────────────

// The first chapter of each day of the month. 119 takes the 25th and the 26th.
const PSALMS = [1, 10, 18, 23, 29, 35, 39, 44, 49, 55, 60, 66, 69, 72, 77, 79, 83, 88, 90, 97, 104, 106, 108, 113, 119, 119, 120, 135, 140, 145];
const tehillim = (iso) => {
  const { day } = hebrewParts(iso);
  if (day === 25) return { type: "psalmVerses", chapter: 119, from: 1, to: 96 };
  if (day === 26) return { type: "psalmVerses", chapter: 119, from: 97, to: 176 };
  // A month of 29 days finishes the book on its last.
  const last = day === 30 || (day === 29 && hebrewParts(addDays(iso, 1)).day === 1);
  return { type: "psalms", from: PSALMS[day - 1], to: last ? 150 : PSALMS[day] - 1 };
};

// ── All of them ─────────────────────────────────────────────────────────────

// In the order shown. `start` is the first day a program was learned; before
// it, it is not listed.
const PROGRAMS = [
  { id: "dafYomi", start: "1923-09-11", read: dafYomi },
  { id: "yerushalmi", start: YERUSHALMI_START, read: yerushalmiYomi },
  { id: "halacha", start: DAF_HALACHA_START, read: dafHalacha },
  { id: "tehillim", start: null, read: tehillim },
  { id: "rambam3", start: RAMBAM_START, read: rambam3 },
  { id: "rambam1", start: RAMBAM_START, read: rambam1 },
];

// [{ id, reading }] for the date.
export const dailyStudyOn = (iso) =>
  PROGRAMS.filter(({ start }) => !start || iso >= start)
    .map(({ id, start, read }) => ({ id, reading: read(iso, start ? daysBetween(start, iso) : 0) }))
    .filter(({ reading }) => reading !== null);
