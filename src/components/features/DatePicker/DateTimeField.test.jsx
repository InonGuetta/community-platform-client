// @vitest-environment jsdom
import { test, expect, vi } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { buildTheme } from "../../../theme/theme";
import DateTimeField from "./DateTimeField";

// Scheduling a session: the same calendar, with the hour and the minutes;
// the value stays what the browser's datetime-local wrote.

const Harness = ({ initial = "", min = "2026-12-03T10:00", spy = () => {} }) => {
  const [value, setValue] = useState(initial);
  return (
    <ThemeProvider theme={buildTheme("light", "rtl")}>
      <DateTimeField label="מתי" value={value} min={min} onChange={(v) => { spy(v); setValue(v); }} />
    </ThemeProvider>
  );
};
const field = () => screen.getByLabelText("מתי", { selector: "input" });

test("a day, then the time, written as YYYY-MM-DDTHH:mm", () => {
  const spy = vi.fn();
  render(<Harness spy={spy} />);
  fireEvent.click(field());
  fireEvent.click(screen.getByRole("button", { name: "10 בדצמ׳ 2026" }));
  expect(spy).toHaveBeenLastCalledWith("2026-12-10T18:00");
  expect(field().value).toBe("10 בדצמ׳ 2026, 18:00");
});

test("a day before the earliest allowed is not a button", () => {
  render(<Harness />);
  fireEvent.click(field());
  expect(screen.getByRole("button", { name: "2 בדצמ׳ 2026" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "3 בדצמ׳ 2026" })).not.toBeDisabled();
});
