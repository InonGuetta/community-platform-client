import { expect, it } from "vitest";
import { parsePeople } from "./peopleList";

it("takes the address off a line that has one, and the name off one that has not", () => {
  expect(parsePeople("משה כהן <moshe@example.com>\n2. דוד   לוי\r\n\n• \"שרה\"\nx@y.co, z@y.co")).toEqual([
    "moshe@example.com", "דוד לוי", "שרה", "x@y.co", "z@y.co",
  ]);
});

it("splits names on commas, semicolons and spreadsheet columns", () => {
  expect(parsePeople("משה, דוד; שרה\tרבקה")).toEqual(["משה", "דוד", "שרה", "רבקה"]);
});

it("asks about nobody twice", () => {
  expect(parsePeople("A@x.co\na@x.co\nדוד\nדוד")).toEqual(["A@x.co", "דוד"]);
});
