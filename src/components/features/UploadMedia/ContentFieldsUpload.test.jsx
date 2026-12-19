// @vitest-environment jsdom
import { test, expect } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ContentFieldsUpload from "./ContentFieldsUpload";
import { defaultCreatorName, creatorLabels } from "../../../utilities/constant";

// The lecturer's name: "כללי" is the placeholder, never a value that comes
// back. Deleting the name used to put "כללי" straight back into the box, since
// the label of an empty value was "כללי".

const Form = ({ initial = "" }) => {
  const [values, setValues] = useState({ title: "", description: "", mediaType: "video", courseId: "", creatorName: initial, tags: [] });
  return (
    <ContentFieldsUpload
      values={values}
      onChange={(key, value) => setValues((v) => ({ ...v, [key]: value }))}
      knownCreators={[defaultCreatorName, "הרב כהן"]}
    />
  );
};

const creatorBox = () => screen.getByRole("combobox", { name: creatorLabels.video });

test("deleting the name leaves the box empty, with כללי only as its placeholder", () => {
  render(<Form initial="הרב לוי" />);
  const box = creatorBox();
  expect(box.value).toBe("הרב לוי");
  fireEvent.change(box, { target: { value: "" } });
  fireEvent.blur(box);
  expect(box.value).toBe("");
  expect(box.getAttribute("placeholder")).toBe(defaultCreatorName);
});

test("an empty field starts empty, not with כללי written in it", () => {
  render(<Form />);
  expect(creatorBox().value).toBe("");
});

test("כללי is not offered as a lecturer to choose", () => {
  render(<Form />);
  fireEvent.mouseDown(creatorBox());
  const options = screen.getAllByRole("option").map((o) => o.textContent);
  expect(options).toEqual(["הרב כהן"]);
});
