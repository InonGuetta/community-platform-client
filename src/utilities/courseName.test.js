import { expect, it } from "vitest";
import { courseName } from "./courseName";

const t = (key, { title }) => `${key}|${title}`;

it("adds the word to a bare title", () => {
  expect(courseName(t, "הלכות שבת")).toBe("courses:named|הלכות שבת");
  expect(courseName(t, "קורסים לנוער")).toBe("courses:named|קורסים לנוער");
});

it("never says it twice", () => {
  for (const title of ["קורס הלכות שבת", "הקורס הגדול", "קורס: גמרא", "קורס", "Course on Shabbat", "Halacha course", "Curso de Torá"]) {
    expect(courseName(t, title)).toBe(title);
  }
});

it("leaves an absent title empty", () => {
  expect(courseName(t, undefined)).toBe("");
  expect(courseName(t, "")).toBe("");
});
