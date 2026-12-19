import { test, expect } from "vitest";
import { describeRejection } from "./loggerMiddleware";
import { rejectionOf } from "../../utilities/apiError";

// QA 2026-11-29 §5: a rejected thunk was logged as "[object Object]".

test("a rejection from the API: message, code, status and request id on one line", () => {
  const err = { response: { status: 400, headers: { "x-request-id": "ab12" }, data: { message: "Bad dates", code: "INVALID_DATE_RANGE" } } };
  expect(describeRejection({ payload: rejectionOf(err, "fallback") })).toBe("Bad dates (INVALID_DATE_RANGE, HTTP 400, req ab12)");
});

test("no response at all: the thunk's own fallback, with nothing in brackets", () => {
  expect(describeRejection({ payload: rejectionOf(new Error("boom"), "Failed to fetch media") })).toBe("Failed to fetch media");
});

test("a thunk that threw: Redux Toolkit's error message", () => {
  expect(describeRejection({ error: { message: "x is not a function" } })).toBe("x is not a function");
  expect(describeRejection({})).toBe("unknown");
});

test("never [object Object]", () => {
  expect(describeRejection({ payload: { message: "m", code: "C" } })).not.toContain("[object");
});
