import { test, expect, beforeEach } from "vitest";
import i18n from "../i18n/i18n";
import {
  addDays,
  hebrewParts,
  hebrewMonthStart,
  addHebrewMonths,
  addHebrewYears,
  hebrewMonthGrid,
  hebrewNumeral,
  hebrewMonthName,
  hebrewYearLabel,
  hebrewDateLabel,
} from "./hebrewCalendar";

// The date picker's Hebrew months (the owner, 2026-12-17). Known days to hold
// it to: Rosh Hashanah 5786 fell on 2025-09-23 and 5787 on 2026-09-12; 5787
// is a leap year (Adar I and Adar II), 5786 is not.

beforeEach(async () => {
  await i18n.changeLanguage("he");
});

test("days add across months and years", () => {
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
});

test("Rosh Hashanah is the first of Tishrei", () => {
  expect(hebrewParts("2026-09-12")).toEqual({ day: 1, month: "Tishri", year: 5787 });
  expect(hebrewParts("2025-09-23")).toEqual({ day: 1, month: "Tishri", year: 5786 });
  expect(hebrewMonthStart("2026-09-30")).toBe("2026-09-12");
});

test("months step forward and back, across the new year", () => {
  const tishrei5787 = "2026-09-12";
  const elul5786 = addHebrewMonths(tishrei5787, -1);
  expect(hebrewParts(elul5786)).toMatchObject({ day: 1, month: "Elul", year: 5786 });
  expect(addHebrewMonths(elul5786, 1)).toBe(tishrei5787);
  expect(hebrewParts(addHebrewMonths(tishrei5787, 3))).toMatchObject({ day: 1, month: "Tevet", year: 5787 });
});

test("a year on is the same month, whether or not a second Adar lies between", () => {
  // 5786 is a common year: Tishrei to Tishrei is twelve months.
  expect(addHebrewYears("2025-09-23", 1)).toBe("2026-09-12");
  // 5787 is a leap year: thirteen.
  const tishrei5788 = addHebrewYears("2026-09-12", 1);
  expect(hebrewParts(tishrei5788)).toMatchObject({ day: 1, month: "Tishri", year: 5788 });
  expect(addHebrewYears(tishrei5788, -1)).toBe("2026-09-12");
});

test("the grid holds the month's days, in letters, the first on its weekday", () => {
  // 1 Tishrei 5787 was a Saturday: six days of Elul lead from Sunday.
  const grid = hebrewMonthGrid("2026-09-12", 0);
  expect(grid).toHaveLength(42);
  expect(grid.slice(0, 6).every((c) => !c.inMonth)).toBe(true);
  expect(grid[6]).toEqual({ iso: "2026-09-12", day: "א", inMonth: true });
  expect(grid.filter((c) => c.inMonth)).toHaveLength(30);
  expect(grid.find((c) => c.iso === "2026-09-26").day).toBe("טו");
});

test("numbers in Hebrew letters, as dates and years are written", () => {
  expect(hebrewNumeral(1)).toBe("א׳");
  expect(hebrewNumeral(15)).toBe("ט״ו");
  expect(hebrewNumeral(16)).toBe("ט״ז");
  expect(hebrewNumeral(29)).toBe("כ״ט");
  expect(hebrewNumeral(5787)).toBe("תשפ״ז");
  expect(hebrewNumeral(5800)).toBe("ת״ת");
  expect(hebrewNumeral(15, { marks: false })).toBe("טו");
});

test("worded in Hebrew with letters, in English with digits", async () => {
  expect(hebrewMonthName("2026-09-12")).toBe("תשרי");
  expect(hebrewYearLabel("2026-09-12")).toBe("תשפ״ז");
  expect(hebrewDateLabel("2026-09-26")).toBe("ט״ו בתשרי תשפ״ז");
  await i18n.changeLanguage("en");
  expect(hebrewYearLabel("2026-09-12")).toBe("5787");
  expect(hebrewDateLabel("2026-09-26")).toBe("15 Tishri 5787");
  expect(hebrewMonthGrid("2026-09-12", 0)[6].day).toBe(1);
  expect(hebrewDateLabel("")).toBe("");
  for (const language of ["fr", "es"]) {
    await i18n.changeLanguage(language);
    expect(hebrewDateLabel("2026-09-26"), language).toMatch(/5787$/);
  }
});
