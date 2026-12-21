import { test, expect } from "vitest";
import { addDays } from "./hebrewCalendar";
import { PARASHOT, parashaOn } from "./parasha";

// The weekly portion as read in Israel. While it was written it was compared
// with @hebcal/core's (GPL, so not a dependency here) on every Shabbat from
// 1900 to August 2045, and matched.

test("known Shabbatot", () => {
  expect(parashaOn("2026-12-19")).toEqual(["vayigash"]);
  expect(parashaOn("2026-12-26")).toEqual(["vayechi"]);
  expect(parashaOn("2026-10-10")).toEqual(["bereshit"]);
  expect(parashaOn("2026-12-25")).toEqual([]);
});

test("a festival's Shabbat has no portion", () => {
  // Rosh Hashanah, Sukkot, Shemini Atzeret, Chol HaMoed Pesach.
  for (const iso of ["2026-09-12", "2026-09-26", "2026-10-03", "2027-04-24"]) expect(parashaOn(iso), iso).toEqual([]);
  // Chanukah and Rosh Chodesh displace nothing.
  expect(parashaOn("2026-12-12")).toEqual(["miketz"]);
});

test("pairs are joined in a common year and parted in a leap one", () => {
  // 5786, common.
  expect(parashaOn("2026-03-14")).toEqual(["vayakhel", "pekudei"]);
  expect(parashaOn("2026-05-09")).toEqual(["behar", "bechukotai"]);
  expect(parashaOn("2026-09-05")).toEqual(["nitzavim", "vayelech"]);
  // 5787, leap.
  expect(parashaOn("2027-03-06")).toEqual(["vayakhel"]);
  expect(parashaOn("2027-03-13")).toEqual(["pekudei"]);
});

test("in Israel, Behar and Bechukotai part when Pesach begins on Shabbat", () => {
  expect(parashaOn("2018-05-05")).toEqual(["behar"]);
  expect(parashaOn("2018-05-12")).toEqual(["bechukotai"]);
});

test("every portion is read once a year, in order", () => {
  for (const simchatTorah of ["2023-10-07", "2024-10-24", "2025-10-14", "2026-10-03"]) {
    const read = [];
    for (let iso = addDays(simchatTorah, 1); read.at(-1) !== "haazinu"; iso = addDays(iso, 1)) read.push(...parashaOn(iso));
    expect(read, simchatTorah).toEqual(PARASHOT);
  }
});

// Abroad was compared the same way on every Shabbat of 2000–2045, and matched.
test("abroad: a Shabbat that is the second day of Shavuot puts abroad a portion behind until Chukat-Balak", () => {
  // 5786: Shavuot was Friday 22 May 2026.
  expect([parashaOn("2026-05-23", true), parashaOn("2026-05-23")]).toEqual([[], ["naso"]]);
  expect([parashaOn("2026-06-20", true), parashaOn("2026-06-20")]).toEqual([["korach"], ["chukat"]]);
  expect([parashaOn("2026-06-27", true), parashaOn("2026-06-27")]).toEqual([["chukat", "balak"], ["balak"]]);
  expect(parashaOn("2026-07-04", true)).toEqual(parashaOn("2026-07-04"));
});

test("abroad: every portion, once, from Simchat Torah to Haazinu", () => {
  for (const simchatTorah of ["2025-10-14", "2026-10-03", "2027-10-23", "2028-10-12"]) {
    const read = [];
    for (let iso = addDays(simchatTorah, 1); read.at(-1) !== "haazinu"; iso = addDays(iso, 1)) read.push(...parashaOn(iso, true));
    expect(read, simchatTorah).toEqual(PARASHOT);
  }
});
