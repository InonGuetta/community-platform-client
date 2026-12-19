import { test, expect } from "vitest";
import { nameMatches } from "./nameSearch";

test("part of a name finds it, and the words may come in any order", () => {
  expect(nameMatches("הרב מאיר אליהו", "אלי")).toBe(true);
  expect(nameMatches("הרב מאיר אליהו", "אליהו מאיר")).toBe(true);
  expect(nameMatches("הרב מאיר אליהו", "מאיר טוביה")).toBe(false);
});

test("nothing typed matches every name", () => {
  expect(nameMatches("הרב מאיר אליהו", "")).toBe(true);
  expect(nameMatches("הרב מאיר אליהו", "  ")).toBe(true);
});

test("quote marks, points, accents, hyphens and case do not count", () => {
  expect(nameMatches("הרצ״ל", "הרצל")).toBe(true);
  expect(nameMatches("הרצל", 'הרצ"ל')).toBe(true);
  expect(nameMatches("מֹשֶׁה", "משה")).toBe(true);
  expect(nameMatches("בן־ציון", "בן ציון")).toBe(true);
  expect(nameMatches("René Cohen", "rene")).toBe(true);
});
