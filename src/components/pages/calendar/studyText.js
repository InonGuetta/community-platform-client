import { hebrewNumberLabel as num } from "../../../utilities/hebrewCalendar";
import { RAMBAM_PARTS } from "../../../utilities/dailyStudy";

// How the calendar page words a reading (dailyStudy.js gives codes and
// numbers). `t` is the "study" namespace's.

const rambamPart = (t, { section, from, to, haggadah }) => {
  if (haggadah) return t("refs.haggadah");
  const name = t(`rambam.${section}`);
  if (RAMBAM_PARTS.has(section)) return to - from === 2 ? name : t("refs.part", { name, from: num(from), total: num(3) });
  return t(from === to ? "refs.chapter" : "refs.chapters", { name, from: num(from), to: num(to) });
};

const halachaPlace = (t, { siman, seif }) =>
  seif === null ? t("refs.siman", { siman: num(siman) }) : t("refs.seif", { siman: num(siman), from: num(seif) });

const halacha = (t, from, to) => {
  if (from.siman === to.siman && from.seif !== to.seif) return t("refs.seifim", { siman: num(from.siman), from: num(from.seif), to: num(to.seif) });
  const [a, b] = [from, to].map((place) => halachaPlace(t, place));
  return a === b ? a : `${a} – ${b}`;
};

const WORDS = {
  none: (t) => t("none"),
  review: (t) => t("review"),
  daf: (t, r) => t("refs.daf", { name: t(`tractates.${r.tractate}`), daf: num(r.daf) }),
  halacha: (t, r) => halacha(t, r.from, r.to),
  rambam: (t, r) => r.parts.map((part) => rambamPart(t, part)).join(" · "),
  psalms: (t, r) => t("refs.psalms", { from: num(r.from), to: num(r.to) }),
  psalmVerses: (t, r) => t("refs.psalmVerses", { chapter: num(r.chapter), from: num(r.from), to: num(r.to) }),
};

// A range is never broken over two lines: a word joiner on each side of its dash.
const unbroken = (text) => text.replace(/(\S)–(\S)/g, "$1\u2060–\u2060$2");

export const readingLabel = (t, reading) => unbroken(WORDS[reading.type](t, reading));
