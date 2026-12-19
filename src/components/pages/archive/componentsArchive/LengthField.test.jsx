// @vitest-environment jsdom
import { test, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import LengthField from "./LengthField";

const openManual = (value = "") => {
  const onChange = vi.fn();
  render(<LengthField value={value} onChange={onChange} />);
  fireEvent.mouseDown(screen.getByRole("combobox"));
  fireEvent.click(screen.getByRole("option", { name: "הזנה ידנית" }));
  return onChange;
};
const field = (name) => screen.getByRole("textbox", { name });
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const clock = (end) => `${field(`${end} שעות`).value}:${field(`${end} דקות`).value}`;

test("a minute past 59 is the next hour, and a minute before it is 59 again", () => {
  openManual("59-");
  expect(clock("החל מ־")).toBe("0:59");
  press("הגדלה: החל מ־ דקות");
  expect(clock("החל מ־")).toBe("1:00");
  press("הקטנה: החל מ־ דקות");
  expect(clock("החל מ־")).toBe("0:59");
  fireEvent.keyDown(field("החל מ־ דקות"), { key: "ArrowUp" });
  expect(clock("החל מ־")).toBe("1:00");
  press("הגדלה: החל מ־ שעות");
  expect(clock("החל מ־")).toBe("2:00");
});

test("75 typed under minutes is 1:15 once the field is left, and applies on done", async () => {
  const onChange = openManual();
  fireEvent.change(field("החל מ־ דקות"), { target: { value: "15" } });
  fireEvent.blur(field("החל מ־ דקות"));
  fireEvent.change(field("עד דקות"), { target: { value: "75" } });
  expect(clock("עד")).toBe("0:75");
  expect(screen.getByText("15 דק׳ – 1 שע׳ 15 דק׳")).toBeInTheDocument();
  fireEvent.blur(field("עד דקות"));
  expect(clock("עד")).toBe("1:15");
  expect(onChange).not.toHaveBeenCalled();
  press("סיום");
  expect(onChange).toHaveBeenCalledWith("15-75");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("typing hours keeps the minutes", () => {
  openManual("20-");
  fireEvent.change(field("החל מ־ שעות"), { target: { value: "2" } });
  expect(clock("החל מ־")).toBe("2:20");
});

test("a range the wrong way round says so and is not applied", () => {
  const onChange = openManual("30-40");
  fireEvent.change(field("החל מ־ שעות"), { target: { value: "1" } });
  expect(screen.getByText("אורך ההתחלה גדול מאורך הסיום")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "סיום" })).toBeDisabled();
  fireEvent.keyDown(field("החל מ־ שעות"), { key: "Escape" });
  expect(onChange).not.toHaveBeenCalled();
});

test("opening over a ready range and leaving it alone keeps it", () => {
  const onChange = openManual("medium");
  expect(clock("עד")).toBe("0:30");
  press("סיום");
  expect(onChange).not.toHaveBeenCalled();
});

test("the field shows the typed range, and clearing it clears the filter", () => {
  const onChange = openManual("15-80");
  expect(screen.getByRole("combobox", { hidden: true })).toHaveTextContent("15 דק׳ – 1 שע׳ 20 דק׳");
  press("ניקוי");
  expect(clock("עד")).toBe(":");
  press("סיום");
  expect(onChange).toHaveBeenCalledWith("");
});

test("back returns to the list of ranges and applies nothing", async () => {
  const onChange = openManual();
  fireEvent.change(field("עד דקות"), { target: { value: "40" } });
  press("חזרה");
  expect(onChange).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  fireEvent.click(screen.getByRole("option", { name: "0–15 דקות" }));
  expect(onChange).toHaveBeenCalledWith("short");
});
