// @vitest-environment jsdom
import { test, expect, vi } from "vitest";
import { act, render, screen, fireEvent } from "@testing-library/react";
import CreatorField from "./CreatorField";

const NAMES = ["הרב אברהם וינברג", "הרב מאיר אליהו", "הרב מאיר טוביה", "כללי"];
const open = (value = "") => {
  const onChange = vi.fn();
  render(<CreatorField names={NAMES} value={value} onChange={onChange} />);
  const input = screen.getByRole("combobox", { name: "מרצה / מחבר" });
  // Typed into without focus, MUI puts the chosen name straight back.
  act(() => input.focus());
  return { onChange, input };
};
const type = (input, text) => fireEvent.change(input, { target: { value: text } });
const options = () => screen.queryAllByRole("option").map((o) => o.textContent);

test("the names narrow as a name is typed, and choose nothing yet", () => {
  const { onChange, input } = open();
  fireEvent.mouseDown(input);
  expect(options()).toEqual(NAMES);
  type(input, "מאיר");
  expect(options()).toEqual(["הרב מאיר אליהו", "הרב מאיר טוביה"]);
  type(input, "מאיר ט");
  expect(options()).toEqual(["הרב מאיר טוביה"]);
  expect(onChange).not.toHaveBeenCalled();
});

test("Enter chooses the first name left, and a press chooses the one pressed", () => {
  const { onChange, input } = open();
  type(input, "טוביה");
  fireEvent.keyDown(input, { key: "Enter" });
  expect(onChange).toHaveBeenLastCalledWith("הרב מאיר טוביה");
  type(input, "מאיר");
  fireEvent.click(screen.getByRole("option", { name: "הרב מאיר אליהו" }));
  expect(onChange).toHaveBeenLastCalledWith("הרב מאיר אליהו");
});

test("a name nobody has says so", () => {
  const { input } = open();
  type(input, "בנימין");
  expect(options()).toEqual([]);
  expect(screen.getByText("לא נמצא שם תואם")).toBeInTheDocument();
});

test("a half-typed name left behind goes back to the one chosen", () => {
  const { onChange, input } = open("הרב מאיר אליהו");
  type(input, "טו");
  expect(input.value).toBe("טו");
  act(() => input.blur());
  expect(input.value).toBe("הרב מאיר אליהו");
  expect(onChange).not.toHaveBeenCalled();
});

test("clearing the name is every lecturer again", () => {
  const { onChange, input } = open("הרב מאיר אליהו");
  expect(input.value).toBe("הרב מאיר אליהו");
  fireEvent.click(screen.getByTitle("ניקוי השם"));
  expect(onChange).toHaveBeenCalledWith("");
});
