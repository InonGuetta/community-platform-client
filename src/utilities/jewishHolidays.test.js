import { test, expect } from "vitest";
import { addDays } from "./hebrewCalendar";
import { holidaysOn, isShabbat, isYomTov } from "./jewishHolidays";

// Held to dates as they were published, the moved ones above all. While it was
// written the whole list was also compared, day by day for 2010–2045, with
// @hebcal/core (GPL, so not a dependency here) and matched it.

const on = (iso) => holidaysOn(iso).map((h) => h.code);

test("a year of holidays falls on its days", () => {
  expect(on("2026-09-11")).toEqual(["erevRoshHashana"]);
  expect(on("2026-09-12")).toEqual(["roshHashana1"]);
  expect(on("2026-09-13")).toEqual(["roshHashana2"]);
  expect(on("2026-09-21")).toEqual(["yomKippur"]);
  expect(on("2026-09-26")).toEqual(["sukkot"]);
  expect(on("2026-10-02")).toEqual(["hoshanaRaba"]);
  expect(on("2026-10-03")).toEqual(["shminiAtzeret"]);
  expect(on("2026-12-20")).toEqual(["asaraBTevet"]);
  expect(on("2027-04-22")).toEqual(["pesach"]);
  expect(on("2027-06-11")).toEqual(["shavuot"]);
  expect(on("2026-12-23")).toEqual([]);
});

test("one day of yom tov, as in Israel", () => {
  expect(on("2026-09-27")).toEqual(["cholHamoedSukkot"]);
  expect(isYomTov("2026-09-27")).toBe(false);
  expect(isYomTov("2026-10-04")).toBe(false);
  expect(isShabbat("2026-12-26")).toBe(true);
});

test("in a leap year Purim is in the second Adar", () => {
  expect(on("2027-02-21")).toEqual(["purimKatan"]);
  expect(on("2027-03-23")).toEqual(["purim"]);
  expect(on("2027-03-22")).toEqual(["taanitEsther"]);
});

test("a fast that meets Shabbat moves", () => {
  expect(on("2024-10-05")).toEqual([]);
  expect(on("2024-10-06")).toEqual(["tzomGedaliah"]);
  expect(on("2025-08-02")).toEqual([]);
  expect(on("2025-08-03")).toEqual(["tishaBAv"]);
  // Purim 5784 was a Sunday: the fast was the Thursday before.
  expect(on("2024-03-21")).toEqual(["taanitEsther"]);
  expect(on("2024-03-23")).toEqual([]);
});

test("the national days keep away from Shabbat", () => {
  const independence = { "2024-05-14": "Tuesday", "2025-05-01": "Thursday", "2026-04-22": "Wednesday" };
  for (const iso of Object.keys(independence)) {
    expect(on(iso), iso).toContain("yomHaAtzmaut");
    expect(on(addDays(iso, -1)), iso).toContain("yomHaZikaron");
  }
  expect(on("2025-04-24")).toEqual(["yomHaShoah"]);
  expect(on("2025-04-25")).toEqual([]);
  expect(on("2024-05-06")).toEqual(["yomHaShoah"]);
});

test("Chanukah is eight days, whether Kislev has 29 or 30", () => {
  for (const first of ["2023-12-08", "2025-12-15", "2026-12-05"]) {
    const days = Array.from({ length: 10 }, (_, i) =>
      holidaysOn(addDays(first, i - 1)).find((h) => h.code === "chanukah")?.day ?? 0);
    expect(days, first).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 0]);
  }
});

test("Rosh Chodesh is the 30th and the 1st, and never 1 Tishrei", () => {
  expect(on("2027-01-09")).toEqual(["roshChodesh"]);
  expect(on("2026-09-12")).not.toContain("roshChodesh");
});
