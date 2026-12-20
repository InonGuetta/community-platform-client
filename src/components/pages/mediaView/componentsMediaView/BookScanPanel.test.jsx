// @vitest-environment jsdom
import { expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import BookScanPanel from "./BookScanPanel";

// "סריקת הספר" (PRD PIPE-14): what the panel says and offers in each state.

const show = (transcript, scanning = false) => {
  const onScan = vi.fn();
  render(<BookScanPanel transcript={transcript} scanning={scanning} onScan={onScan} />);
  return onScan;
};

test("a book never scanned: what it does, and the button — with no transcript row at all", () => {
  const onScan = show(undefined);
  fireEvent.click(screen.getByRole("button"));
  expect(onScan).toHaveBeenCalledTimes(1);
});

test("while it runs: how many pages are read, and no button", () => {
  show({ book_scan_status: "running", book_scan_pages: 547, book_scan_done: 120 }, true);
  expect(screen.getByRole("status")).toHaveTextContent(/120.*547/);
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "22");
  expect(screen.queryByRole("button")).toBeNull();
});

test("stopped in the middle: why, what is kept, and going on from there", () => {
  show({ book_scan_status: "error", book_scan_error: "AI_BUDGET_EXCEEDED", book_scan_pages: 547, book_scan_done: 120 });
  expect(screen.getByRole("alert")).toHaveTextContent(/120/);
  expect(screen.getByRole("button")).toBeInTheDocument();
});

test("finished: no button — unless a better model has been chosen since", () => {
  show({ book_scan_status: "done", book_scan_outdated: false });
  expect(screen.queryByRole("button")).toBeNull();
  show({ book_scan_status: "done", book_scan_outdated: true });
  expect(screen.getByRole("button")).toBeInTheDocument();
});

// A scan replaces the text a summary reads: it waits while one is written.
test("while a summary is being written, the scan waits", () => {
  const onScan = vi.fn();
  render(<BookScanPanel transcript={{ status: "analyzing" }} scanning={false} summarizing onScan={onScan} />);
  fireEvent.click(screen.getByRole("button"));
  expect(screen.getByRole("button")).toBeDisabled();
  expect(onScan).not.toHaveBeenCalled();
});

// Pages the model would not read kept the PDF's text; the server counts them out
// of book_scan_done and lets the scan go on. Before, "done" meant no button, and
// those pages kept the broken text for good.
test("finished with pages the model would not read: how many, and going on", () => {
  const onScan = show({ book_scan_status: "done", book_scan_outdated: false, book_scan_pages: 547, book_scan_done: 527 });
  expect(screen.getByText(/20.*547/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "המשך הסריקה" }));
  expect(onScan).toHaveBeenCalledTimes(1);
});
