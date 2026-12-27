import { test, expect } from "vitest";
import { dailyStudyOn } from "./dailyStudy";
import { addDays } from "./hebrewCalendar";

// While it was written every program but Chumash was compared with
// @hebcal/learning's (which needs the GPL @hebcal/core, so not a dependency
// here) on each day from 1923 to August 2045, and matched — but for the 31 amudim of
// Kinnim, Tamid and Middot, which hebcal numbers from 2a and the printed page
// from 22b.

const on = (iso, id, diaspora) => dailyStudyOn(iso, diaspora).find((s) => s.id === id)?.reading;

test("a known day, 17 Tevet 5787", () => {
  expect(Object.fromEntries(dailyStudyOn("2026-12-27").map(({ id, reading }) => [id, reading]))).toEqual({
    dafYomi: { type: "daf", tractate: "temurah", daf: 7 },
    amudYomi: { type: "amud", tractate: "sukkah", daf: 36, side: "B" },
    yerushalmi: { type: "daf", tractate: "avodahZarah", daf: 12 },
    mishnah: { type: "mishnah", parts: [{ tractate: "negaim", chapter: 11, from: 9, to: 10 }] },
    halacha: { type: "halacha", from: { siman: 452, seif: 2 }, to: { siman: 452, seif: 2 } },
    kitzur: { type: "halacha", from: { siman: 42, seif: 20 }, to: { siman: 43, seif: 3 } },
    rambam3: { type: "rambam", parts: [{ section: "edut", from: 20, to: 22 }] },
    rambam1: { type: "rambam", parts: [{ section: "nedarim", from: 4, to: 4 }] },
    chumash: { type: "aliyah", parasha: ["shemot"], aliyah: 1 },
    tehillim: { type: "psalms", from: 83, to: 87 },
    nach: { type: "nach", book: "hosea", chapter: 6 },
  });
});

test("Daf Yomi: the cycles begin where they began, and the tractates after Meilah keep the printed pages", () => {
  for (const iso of ["1923-09-11", "1975-06-24", "2020-01-05", "2027-06-08"]) expect(on(iso, "dafYomi"), iso).toEqual({ type: "daf", tractate: "berakhot", daf: 2 });
  expect(on("2020-01-04", "dafYomi")).toEqual({ type: "daf", tractate: "niddah", daf: 73 });
  const seen = {};
  for (let iso = "2020-01-05"; iso < "2027-06-08"; iso = addDays(iso, 1)) (seen[on(iso, "dafYomi").tractate] ??= []).push(on(iso, "dafYomi").daf);
  expect(seen.kinnim).toEqual([23, 24, 25]);
  expect([seen.tamid[0], seen.tamid.at(-1), seen.middot[0], seen.middot.at(-1)]).toEqual([26, 33, 34, 37]);
});

test("the amud of Kinnim opens on 22b", () => {
  expect(on("2038-02-11", "amudYomi")).toEqual({ type: "amud", tractate: "kinnim", daf: 22, side: "B" });
});

test("the Yerushalmi rests on Yom Kippur and 9 Av, moved from Shabbat too, and goes on after", () => {
  // 10 Tishrei 5787; 9 Av 5785 was a Shabbat, so the fast was on Sunday.
  for (const iso of ["2026-09-21", "2025-08-03"]) {
    expect(on(iso, "yerushalmi"), iso).toEqual({ type: "none" });
    const [before, after] = [on(addDays(iso, -1), "yerushalmi"), on(addDays(iso, 1), "yerushalmi")];
    expect(after).toEqual({ ...before, daf: before.daf + 1 });
  }
  expect(on("2022-11-14", "yerushalmi")).toEqual({ type: "daf", tractate: "berakhot", daf: 1 });
});

test("the halacha program: review on Friday and Shabbat, and nothing outside its table", () => {
  expect(on("2027-01-01", "halacha")).toEqual({ type: "review" });
  expect(on("2027-01-02", "halacha")).toEqual({ type: "review" });
  expect(on("2027-08-31", "halacha")).toMatchObject({ from: { siman: 514, seif: 8 } });
  expect(on("2027-09-01", "halacha")).toBeUndefined();
  expect(on("2022-02-19", "halacha")).toBeUndefined();
});

test("the Kitzur follows the Hebrew year: Adar's portions in Adar II, and every day of a common year has one", () => {
  // As kitzur.co.il's own calendar has them: 13 Adar II, 18 and 30 Tishrei, 15 Elul.
  expect(on("2027-03-22", "kitzur")).toEqual({ type: "halacha", from: { siman: 142, seif: 6 }, to: { siman: 142, seif: 10 } });
  expect(on("2026-09-29", "kitzur")).toMatchObject({ to: { siman: 98, seif: 32 } });
  expect(on("2026-10-11", "kitzur")).toEqual({ type: "halacha", from: { siman: 5, seif: 9 }, to: { siman: 5, seif: 16 } });
  expect(on("2027-09-17", "kitzur")).toEqual({ type: "klalim" });
  expect(on("2027-02-20", "kitzur")).toEqual({ type: "none" });
  // 5786, a common year with a short Cheshvan.
  for (let iso = "2025-09-23"; iso < "2026-09-12"; iso = addDays(iso, 1)) {
    const { type, from, to } = on(iso, "kitzur");
    if (type === "klalim") continue;
    expect(type, iso).toBe("halacha");
    expect(from.siman * 100 + from.seif, iso).toBeLessThanOrEqual(to.siman * 100 + to.seif);
  }
});

test("Rambam: three chapters can cross into another section, and the Haggadah follows Chametz 8", () => {
  expect(on("1984-04-29", "rambam3")).toEqual({ type: "rambam", parts: [{ section: "introduction", from: 1, to: 3 }] });
  const readings = [];
  for (let iso = "1984-04-29", i = 0; i < 339; i += 1, iso = addDays(iso, 1)) readings.push(on(iso, "rambam3").parts);
  expect(readings.find((parts) => parts.some((p) => p.haggadah))).toEqual([
    { section: "chametz", from: 8, to: 8 }, { section: "chametz", haggadah: true }, { section: "shofar", from: 1, to: 2 },
  ]);
});

test("Chumash: the coming Shabbat's portion by weekday, and Vezot Haberakhah until Simchat Torah", () => {
  expect(on("2027-01-02", "chumash")).toEqual({ type: "aliyah", parasha: ["shemot"], aliyah: 7 });
  // Chol HaMoed Pesach's Shabbat reads its own portion, so the week learns the next.
  expect(on("2027-04-24", "chumash")).toMatchObject({ parasha: ["achareiMot"], aliyah: 7 });
  expect(on("2026-10-03", "chumash")).toEqual({ type: "vezotHaberakhah" });
  expect(on("2026-10-04", "chumash")).toEqual({ type: "aliyah", parasha: ["bereshit"], aliyah: 1 });
  expect(on("2026-10-04", "chumash", true)).toEqual({ type: "vezotHaberakhah" });
});

test("Tehillim is finished every month, long or short", () => {
  // 25 and 26 Tevet; 29 Tevet (a short month); 29 and 30 Shevat.
  expect(on("2027-01-04", "tehillim")).toEqual({ type: "psalmVerses", chapter: 119, from: 1, to: 96 });
  expect(on("2027-01-05", "tehillim")).toEqual({ type: "psalmVerses", chapter: 119, from: 97, to: 176 });
  expect(on("2027-01-08", "tehillim")).toEqual({ type: "psalms", from: 140, to: 150 });
  expect(on("2027-02-06", "tehillim")).toEqual({ type: "psalms", from: 140, to: 144 });
  expect(on("2027-02-07", "tehillim")).toEqual({ type: "psalms", from: 145, to: 150 });
});

test("before a program began it is not listed", () => {
  expect(dailyStudyOn("1900-01-01").map((s) => s.id)).toEqual(["kitzur", "chumash", "tehillim"]);
});
