// @vitest-environment jsdom
import { test, expect, vi, beforeEach } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { buildTheme } from "../../../theme/theme";
import DateRangeField from "./DateRangeField";

// The site's date range (the owner's design, 2026-12-03): one field, two
// calendars — "ממתי" and "עד מתי" — that cannot be chosen inside out.

const Harness = ({ initial = ["", ""], min = "", max = "2026-02-20", onChangeSpy = () => {} }) => {
  const [[from, to], setRange] = useState(initial);
  return (
    <ThemeProvider theme={buildTheme("light", "rtl")}>
      <DateRangeField
        label="בחירת תאריכים"
        from={from}
        to={to}
        min={min}
        max={max}
        onChange={(f, t) => { onChangeSpy(f, t); setRange([f, t]); }}
      />
    </ThemeProvider>
  );
};

// The calendar chosen is remembered in this browser; every test starts in Gregorian.
beforeEach(() => localStorage.clear());

const field = () => screen.getByLabelText("בחירת תאריכים", { selector: "input" });
const calendar = (title) => screen.getByRole("heading", { name: title }).parentElement;
const day = (title, label) => within(calendar(title)).getByRole("button", { name: label });

test("empty, it says any date; it opens two calendars, ממתי and עד מתי", () => {
  render(<Harness />);
  expect(field().value).toBe("");
  expect(field().getAttribute("placeholder")).toBe("כל התאריכים");
  fireEvent.click(field());
  expect(screen.getByRole("heading", { name: "ממתי" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "עד מתי" })).toBeTruthy();
  // The weekdays as letters, Sunday first.
  expect(within(calendar("ממתי")).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["א", "ב", "ג", "ד", "ה", "ו", "ש"]);
});

test("choosing both ends writes the range, and the field shows it", () => {
  const spy = vi.fn();
  render(<Harness onChangeSpy={spy} />);
  fireEvent.click(field());
  fireEvent.click(day("ממתי", "14 בינו׳ 2026"));
  expect(spy).toHaveBeenLastCalledWith("2026-01-14", "");
  fireEvent.click(day("עד מתי", "14 בפבר׳ 2026"));
  expect(spy).toHaveBeenLastCalledWith("2026-01-14", "2026-02-14");
  expect(field().value).toBe("14 בינו׳ 2026 – 14 בפבר׳ 2026");
  expect(day("עד מתי", "14 בפבר׳ 2026").getAttribute("aria-pressed")).toBe("true");
});

test("a range cannot be turned inside out, nor reach past the last allowed day", () => {
  render(<Harness initial={["2026-02-10", "2026-02-14"]} />);
  fireEvent.click(field());
  // "עד מתי" before "ממתי", and "ממתי" after "עד מתי", are not buttons to press.
  expect(day("עד מתי", "9 בפבר׳ 2026")).toBeDisabled();
  expect(day("ממתי", "15 בפבר׳ 2026")).toBeDisabled();
  expect(day("עד מתי", "21 בפבר׳ 2026")).toBeDisabled();
  expect(day("עד מתי", "20 בפבר׳ 2026")).not.toBeDisabled();
});

test("clearing empties both ends", () => {
  const spy = vi.fn();
  render(<Harness initial={["2026-01-14", "2026-02-14"]} onChangeSpy={spy} />);
  fireEvent.click(screen.getByRole("button", { name: "ניקוי" }));
  expect(spy).toHaveBeenLastCalledWith("", "");
  expect(field().value).toBe("");
});

test("the arrows move a calendar a month or a year", () => {
  render(<Harness initial={["2026-01-14", ""]} />);
  fireEvent.click(field());
  const from = calendar("ממתי");
  expect(within(from).getByText("ינואר")).toBeTruthy();
  fireEvent.click(within(from).getByRole("button", { name: "חודש הבא" }));
  expect(within(from).getByText("פברואר")).toBeTruthy();
  fireEvent.click(within(from).getByRole("button", { name: "שנה קודמת" }));
  expect(within(from).getByText("2025")).toBeTruthy();
});

// The archive's oldest lesson is the first day offered (the owner, 2026-12-16):
// nothing before it can be chosen at either end, and the arrows stop there.
test("no day before `min` can be chosen, and the arrows go no further back", () => {
  render(<Harness min="2026-01-10" />);
  fireEvent.click(field());
  const from = calendar("ממתי");
  // Opened near today, the "ממתי" calendar is on January — the first month.
  expect(within(from).getByText("ינואר")).toBeTruthy();
  expect(day("ממתי", "9 בינו׳ 2026")).toBeDisabled();
  expect(day("ממתי", "10 בינו׳ 2026")).not.toBeDisabled();
  expect(within(from).getByRole("button", { name: "חודש קודם" })).toBeDisabled();
  expect(within(from).getByRole("button", { name: "שנה קודמת" })).toBeDisabled();
  // "עד מתי" too, a year back from February lands on January, not on 2025.
  const to = calendar("עד מתי");
  fireEvent.click(within(to).getByRole("button", { name: "שנה קודמת" }));
  expect(within(to).getByText("ינואר")).toBeTruthy();
  expect(within(to).getByText("2026")).toBeTruthy();
  expect(day("עד מתי", "9 בינו׳ 2026")).toBeDisabled();
  // And forward no further than the month of `max`.
  expect(within(to).getByRole("button", { name: "חודש הבא" })).not.toBeDisabled();
  fireEvent.click(within(to).getByRole("button", { name: "חודש הבא" }));
  expect(within(to).getByRole("button", { name: "חודש הבא" })).toBeDisabled();
});

// "לועזי | עברי" (the owner, 2026-12-17): the same days in Hebrew months. What
// is chosen is still a Gregorian date — only the layout and the wording change.
test("in the Hebrew calendar, days are laid out and worded in Hebrew and chosen as Gregorian dates", () => {
  const spy = vi.fn();
  render(<Harness max="2026-09-30" onChangeSpy={spy} />);
  fireEvent.click(field());
  expect(screen.getByRole("radio", { name: "לועזי" }).getAttribute("aria-checked")).toBe("true");
  fireEvent.click(screen.getByRole("radio", { name: "עברי" }));
  const to = calendar("עד מתי");
  // "עד מתי" opens on the month of the last day, 1 Tishrei 5787 = 12.9.2026.
  expect(within(to).getByText("תשרי")).toBeTruthy();
  expect(within(to).getByText("תשפ״ז")).toBeTruthy();
  fireEvent.click(day("עד מתי", "ט״ו בתשרי תשפ״ז"));
  expect(spy).toHaveBeenLastCalledWith("", "2026-09-26");
  expect(field().value).toBe("… – ט״ו בתשרי תשפ״ז");
  // The last day (30.9 = 19 Tishrei) still bounds it, in either calendar.
  expect(day("עד מתי", "י״ט בתשרי תשפ״ז")).not.toBeDisabled();
  expect(day("עד מתי", "כ׳ בתשרי תשפ״ז")).toBeDisabled();
  expect(within(to).getByRole("button", { name: "חודש הבא" })).toBeDisabled();
  // Remembered, and back to Gregorian on request.
  expect(localStorage.getItem("datePickerCalendar")).toBe("hebrew");
  fireEvent.click(screen.getByRole("radio", { name: "לועזי" }));
  expect(within(calendar("עד מתי")).getByText("ספטמבר")).toBeTruthy();
  expect(field().value).toBe("… – 26 בספט׳ 2026");
});
