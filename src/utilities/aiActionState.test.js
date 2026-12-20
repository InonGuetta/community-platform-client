import { describe, it, expect } from "vitest";
import { isAiActionBusy, aiActionOutcome, bookScanPagesLeft } from "./aiActionState";

describe("an AI action's status", () => {
  it("is busy while queued or running, and not otherwise", () => {
    expect(isAiActionBusy("queued")).toBe(true);
    expect(isAiActionBusy("running")).toBe(true);
    for (const status of ["done", "error", null, undefined]) expect(isAiActionBusy(status)).toBe(false);
  });

  it("announces finishing and failing — from a busy state only", () => {
    expect(aiActionOutcome("running", "done")).toBe("done");
    expect(aiActionOutcome("queued", "done")).toBe("done");
    expect(aiActionOutcome("running", "error")).toBe("error");
  });

  // A row first seen already finished — the page reloaded after the run — is
  // not news, and must not toast "done" on every visit.
  it("says nothing about a status that was already settled", () => {
    expect(aiActionOutcome(undefined, "done")).toBeNull();
    expect(aiActionOutcome("done", "done")).toBeNull();
    expect(aiActionOutcome("error", "done")).toBeNull();
    expect(aiActionOutcome("queued", "running")).toBeNull();
  });
});

it("a book scan's pages left: only once it is done, never below zero", () => {
  expect(bookScanPagesLeft({ book_scan_status: "done", book_scan_pages: 547, book_scan_done: 527 })).toBe(20);
  expect(bookScanPagesLeft({ book_scan_status: "done", book_scan_pages: 547, book_scan_done: 547 })).toBe(0);
  expect(bookScanPagesLeft({ book_scan_status: "running", book_scan_pages: 547, book_scan_done: 120 })).toBe(0);
  expect(bookScanPagesLeft({ book_scan_status: "done" })).toBe(0);
  expect(bookScanPagesLeft(undefined)).toBe(0);
});
