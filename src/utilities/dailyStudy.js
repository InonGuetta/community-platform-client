// What is learned on a date in the daily programs most widely kept: Daf Yomi and
// its companions, the Mishnah, halacha, Rambam, and the daily Chumash, Tehillim
// and Nach. Codes and numbers only; the calendar page words them
// (pages/calendar/studyText.js, locales/<lng>/study.json).
//
// Almost every program is a cycle: a list of units learned one a day from a
// known first day, over and over. The exceptions are Tehillim (the day of the
// Hebrew month), the Kitzur (the day of the Hebrew year), Chumash (the weekday, in the coming Shabbat's portion) and Daf
// HaYomi B'Halacha (a published table, which ends: dafHalachaTable.js).

import { parseIso } from "./calendar";
import { DAF_HALACHA, DAF_HALACHA_START } from "./dafHalachaTable";
import { addDays, hebrewParts } from "./hebrewCalendar";
import { SATURDAY, shabbatOnOrAfter, weekdayOf } from "./jewishHolidays";
import { KITZUR } from "./kitzurTable";
import { parashaOn } from "./parasha";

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

// [tractate, last daf, amudim]. The first daf is 2, but for the three printed
// as the continuation of Meilah.
const BAVLI = [
  ["berakhot", 64, 125], ["shabbat", 157, 312], ["eruvin", 105, 207], ["pesachim", 121, 240], ["shekalim", 22, 42], ["yoma", 88, 173],
  ["sukkah", 56, 110], ["beitzah", 40, 78], ["roshHashanah", 35, 67], ["taanit", 31, 59], ["megillah", 32, 61], ["moedKatan", 29, 55],
  ["chagigah", 27, 51], ["yevamot", 122, 242], ["ketubot", 112, 222], ["nedarim", 91, 180], ["nazir", 66, 130], ["sotah", 49, 96],
  ["gittin", 90, 178], ["kiddushin", 82, 162], ["bavaKamma", 119, 236], ["bavaMetzia", 119, 235], ["bavaBatra", 176, 350],
  ["sanhedrin", 113, 224], ["makkot", 24, 46], ["shevuot", 49, 96], ["avodahZarah", 76, 150], ["horayot", 14, 25], ["zevachim", 120, 238],
  ["menachot", 110, 217], ["chullin", 142, 281], ["bekhorot", 61, 119], ["arakhin", 34, 65], ["temurah", 34, 65], ["keritot", 28, 54],
  ["meilah", 22, 41], ["kinnim", 25, 6], ["tamid", 33, 17], ["middot", 37, 8], ["niddah", 73, 143],
];
const FIRST_DAF = { kinnim: 23, tamid: 26, middot: 34 };
// Their first amud, in amudim from 0a: Kinnim opens on 22b and Tamid on 25b.
const FIRST_AMUD = { kinnim: 45, tamid: 51, middot: 68 };
const firstDaf = (id) => FIRST_DAF[id] ?? 2;

const DAF_UNITS = BAVLI.map(([id, last]) => [id, last - firstDaf(id) + 1]);
// The first seven cycles learned Shekalim in 12 days, by another edition's pages.
const OLD_DAF_UNITS = DAF_UNITS.map(([id, days]) => [id, id === "shekalim" ? 12 : days]);
const EIGHTH_CYCLE = "1975-06-24";

const dafYomi = (iso, n) => {
  const { id, index } = iso >= EIGHTH_CYCLE ? unitAt(DAF_UNITS, daysBetween(EIGHTH_CYCLE, iso)) : unitAt(OLD_DAF_UNITS, n);
  return { type: "daf", tractate: id, daf: firstDaf(id) + index };
};

const AMUD_UNITS = BAVLI.map(([id, , amudim]) => [id, amudim]);
const amudYomi = (iso, n) => {
  const { id, index } = unitAt(AMUD_UNITS, n);
  const amud = (FIRST_AMUD[id] ?? 4) + index;
  return { type: "amud", tractate: id, daf: Math.floor(amud / 2), side: amud % 2 ? "B" : "A" };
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

// ── Mishnah ─────────────────────────────────────────────────────────────────

// How many mishnayot each chapter has.
const MISHNAH = {
  berakhot: [5, 8, 6, 7, 5, 8, 5, 8, 5],
  peah: [6, 8, 8, 11, 8, 11, 8, 9],
  demai: [4, 5, 6, 7, 11, 12, 8],
  kilayim: [9, 11, 7, 9, 8, 9, 8, 6, 10],
  sheviit: [8, 10, 10, 10, 9, 6, 7, 11, 9, 9],
  terumot: [10, 6, 9, 13, 9, 6, 7, 12, 7, 12, 10],
  maasrot: [8, 8, 10, 6, 8],
  maaserSheni: [7, 10, 13, 12, 15],
  challah: [9, 8, 10, 11],
  orlah: [9, 17, 9],
  bikkurim: [11, 11, 12, 5],
  shabbat: [11, 7, 6, 2, 4, 10, 4, 7, 7, 6, 6, 6, 7, 4, 3, 8, 8, 3, 6, 5, 3, 6, 5, 5],
  eruvin: [10, 6, 9, 11, 9, 10, 11, 11, 4, 15],
  pesachim: [7, 8, 8, 9, 10, 6, 13, 8, 11, 9],
  shekalim: [7, 5, 4, 9, 6, 6, 7, 8],
  yoma: [8, 7, 11, 6, 7, 8, 5, 9],
  sukkah: [11, 9, 15, 10, 8],
  beitzah: [10, 10, 8, 7, 7],
  roshHashanah: [9, 9, 8, 9],
  taanit: [7, 10, 9, 8],
  megillah: [11, 6, 6, 10],
  moedKatan: [10, 5, 9],
  chagigah: [8, 7, 8],
  yevamot: [4, 10, 10, 13, 6, 6, 6, 6, 6, 9, 7, 6, 13, 9, 10, 7],
  ketubot: [10, 10, 9, 12, 9, 7, 10, 8, 9, 6, 6, 4, 11],
  nedarim: [4, 5, 11, 8, 6, 10, 9, 7, 10, 8, 12],
  nazir: [7, 10, 7, 7, 7, 11, 4, 2, 5],
  sotah: [9, 6, 8, 5, 5, 4, 8, 7, 15],
  gittin: [6, 7, 8, 9, 9, 7, 9, 10, 10],
  kiddushin: [10, 10, 13, 14],
  bavaKamma: [4, 6, 11, 9, 7, 6, 7, 7, 12, 10],
  bavaMetzia: [8, 11, 12, 12, 11, 8, 11, 9, 13, 6],
  bavaBatra: [6, 14, 8, 9, 11, 8, 4, 8, 10, 8],
  sanhedrin: [6, 5, 8, 5, 5, 6, 11, 7, 6, 6, 6],
  makkot: [10, 8, 16],
  shevuot: [7, 5, 11, 13, 5, 7, 8, 6],
  eduyot: [14, 10, 12, 12, 7, 3, 9, 7],
  avodahZarah: [9, 7, 10, 12, 12],
  avot: [18, 16, 18, 22, 23, 11],
  horayot: [5, 7, 8],
  zevachim: [4, 5, 6, 6, 8, 7, 6, 12, 7, 8, 8, 6, 8, 10],
  menachot: [4, 5, 7, 5, 9, 7, 6, 7, 9, 9, 9, 5, 11],
  chullin: [7, 10, 7, 7, 5, 7, 6, 6, 8, 4, 2, 5],
  bekhorot: [7, 9, 4, 10, 6, 12, 7, 10, 8],
  arakhin: [4, 6, 5, 4, 6, 5, 5, 7, 8],
  temurah: [6, 3, 5, 4, 6, 5, 6],
  keritot: [7, 6, 10, 3, 8, 9],
  meilah: [4, 9, 8, 6, 5, 6],
  tamid: [4, 5, 9, 3, 6, 3, 4],
  middot: [9, 6, 8, 7, 4],
  kinnim: [4, 5, 6],
  kelim: [9, 8, 8, 4, 11, 4, 6, 11, 8, 8, 9, 8, 8, 8, 6, 8, 17, 9, 10, 7, 3, 10, 5, 17, 9, 9, 12, 10, 8, 4],
  oholot: [8, 7, 7, 3, 7, 7, 6, 6, 16, 7, 9, 8, 6, 7, 10, 5, 5, 10],
  negaim: [6, 5, 8, 11, 5, 8, 5, 10, 3, 10, 12, 7, 12, 13],
  parah: [4, 5, 11, 4, 9, 5, 12, 11, 9, 6, 9, 11],
  tahorot: [9, 8, 8, 13, 9, 10, 9, 9, 9, 8],
  mikvaot: [8, 10, 4, 5, 6, 11, 7, 5, 7, 8],
  niddah: [7, 7, 7, 7, 9, 14, 5, 4, 11, 8],
  makhshirin: [6, 11, 8, 10, 11, 8],
  zavim: [6, 4, 3, 7, 12],
  tevulYom: [5, 8, 6, 7],
  yadayim: [5, 4, 5, 8],
  oktzin: [6, 10, 12],
};
const CHAPTERS = Object.entries(MISHNAH).flatMap(([tractate, sizes]) => sizes.map((size, i) => [{ tractate, chapter: i + 1 }, size]));

// Two a day: [{ tractate, chapter, from, to }], in two parts when the second
// opens another chapter.
const mishnahYomit = (iso, n) => {
  const [a, b] = [2 * n, 2 * n + 1].map((i) => unitAt(CHAPTERS, i));
  const part = ({ id, index }, to = index) => ({ ...id, from: index + 1, to: to + 1 });
  return { type: "mishnah", parts: a.id === b.id ? [part(a, b.index)] : [part(a), part(b)] };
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

// By the date in the Hebrew year. A leap year learns Adar's portions in Adar II
// and rests in Adar I; 30 Cheshvan, which most years lack, has none either.
const kitzurYomi = (iso) => {
  const { day, month } = hebrewParts(iso);
  const text = KITZUR[month === "Adar II" ? "Adar" : month]?.[day - 1];
  if (!text) return { type: "none" };
  if (text === "klalim") return { type: "klalim" };
  const [from, to] = text.split("-").map(place);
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

// ── Tanakh ──────────────────────────────────────────────────────────────────

// Sunday the first aliyah … Shabbat the seventh, of the portion of the coming
// Shabbat; when a festival takes that Shabbat, of the next one read. From the
// Shabbat before Sukkot to Simchat Torah it is Vezot Haberakhah, which no
// Shabbat reads.
const chumash = (iso, n, diaspora) => {
  let shabbat = shabbatOnOrAfter(iso);
  while (parashaOn(shabbat, diaspora).length === 0) shabbat = addDays(shabbat, 7);
  const parasha = parashaOn(shabbat, diaspora);
  const { day, month } = hebrewParts(iso);
  if (parasha[0] === "bereshit" && month === "Tishri" && day <= (diaspora ? 23 : 22)) return { type: "vezotHaberakhah" };
  return { type: "aliyah", parasha, aliyah: weekdayOf(iso) + 1 };
};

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

const NACH = [
  ["joshua", 24], ["judges", 21], ["samuel1", 31], ["samuel2", 24], ["kings1", 22], ["kings2", 25], ["isaiah", 66], ["jeremiah", 52],
  ["ezekiel", 48], ["hosea", 14], ["joel", 4], ["amos", 9], ["obadiah", 1], ["jonah", 4], ["micah", 7], ["nahum", 3], ["habakkuk", 3],
  ["zephaniah", 3], ["haggai", 2], ["zechariah", 14], ["malachi", 3], ["psalms", 150], ["proverbs", 31], ["job", 42], ["songOfSongs", 8],
  ["ruth", 4], ["lamentations", 5], ["ecclesiastes", 12], ["esther", 10], ["daniel", 12], ["ezra", 10], ["nehemiah", 13],
  ["chronicles1", 29], ["chronicles2", 36],
];
const nachYomi = (iso, n) => {
  const { id, index } = unitAt(NACH, n);
  return { type: "nach", book: id, chapter: index + 1 };
};

// ── All of them ─────────────────────────────────────────────────────────────

// In the order shown. `start` is the first day a program was learned; before
// it, it is not listed.
const PROGRAMS = [
  { id: "dafYomi", start: "1923-09-11", read: dafYomi },
  { id: "amudYomi", start: "2023-10-16", read: amudYomi },
  { id: "yerushalmi", start: YERUSHALMI_START, read: yerushalmiYomi },
  { id: "mishnah", start: "1947-05-20", read: mishnahYomit },
  { id: "halacha", start: DAF_HALACHA_START, read: dafHalacha },
  { id: "kitzur", start: null, read: kitzurYomi },
  { id: "rambam3", start: RAMBAM_START, read: rambam3 },
  { id: "rambam1", start: RAMBAM_START, read: rambam1 },
  { id: "chumash", start: null, read: chumash },
  { id: "tehillim", start: null, read: tehillim },
  { id: "nach", start: "2007-11-01", read: nachYomi },
];

// [{ id, reading }] for the date. `diaspora`: the weekly portion as read abroad.
export const dailyStudyOn = (iso, diaspora = false) =>
  PROGRAMS.filter(({ start }) => !start || iso >= start)
    .map(({ id, start, read }) => ({ id, reading: read(iso, start ? daysBetween(start, iso) : 0, diaspora) }))
    .filter(({ reading }) => reading !== null);
