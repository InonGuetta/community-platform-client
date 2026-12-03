import { test, expect } from "vitest";
import { toIso, parseIso, todayIso, addMonths, monthGrid, weekStartFor, weekdayLetters, monthName } from "./calendar";

test("dates as YYYY-MM-DD, and only real ones read back", () => {
  expect(toIso(2026, 1, 4)).toBe("2026-01-04");
  expect(parseIso("2026-02-14")).toEqual({ year: 2026, month: 2, day: 14 });
  expect(parseIso("2026-02-30")).toBeNull();
  expect(parseIso("14/02/2026")).toBeNull();
  expect(parseIso("")).toBeNull();
  expect(todayIso(new Date(2026, 11, 3, 23, 59))).toBe("2026-12-03");
});

test("months add across years", () => {
  expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
  expect(addMonths({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
  expect(addMonths({ year: 2026, month: 6 }, -12)).toEqual({ year: 2025, month: 6 });
});

test("January 2026 from Sunday: three days of December first, then 1 on Thursday", () => {
  const grid = monthGrid(2026, 1, 0);
  expect(grid).toHaveLength(42);
  expect(grid.slice(0, 4).map((c) => [c.day, c.inMonth])).toEqual([[28, false], [29, false], [30, false], [31, false]]);
  expect(grid[4]).toEqual({ iso: "2026-01-01", day: 1, inMonth: true });
  expect(grid.filter((c) => c.inMonth)).toHaveLength(31);
  expect(grid.at(-1).inMonth).toBe(false);
});

test("from Monday the same month starts one place earlier", () => {
  expect(monthGrid(2026, 1, 1)[3]).toEqual({ iso: "2026-01-01", day: 1, inMonth: true });
});

test("the week starts on Monday only in French and Spanish", () => {
  expect(["he", "yi", "en", "fr", "es"].map(weekStartFor)).toEqual([0, 0, 0, 1, 1]);
});

test("Hebrew weekday letters, without the geresh, and the month's name", () => {
  expect(weekdayLetters(0)).toEqual(["א", "ב", "ג", "ד", "ה", "ו", "ש"]);
  expect(monthName(1)).toBe("ינואר");
});
