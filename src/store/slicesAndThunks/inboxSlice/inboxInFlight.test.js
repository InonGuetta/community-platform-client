import { test, expect, vi } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import inboxReducer from "./inboxSlice";
import { fetchInbox } from "./inboxGet";
import { notificationsApi } from "../../../api/notificationsApi";

// QA 2026-11-29 §8: the bell asked again while its last question was still
// unanswered.
vi.mock("../../../api/notificationsApi", () => ({ notificationsApi: { list: vi.fn() } }));

test("a second fetch while one is on its way sends nothing; after it, the next one goes", async () => {
  let answer;
  notificationsApi.list.mockImplementationOnce(() => new Promise((resolve) => { answer = resolve; }));
  const store = configureStore({ reducer: { inbox: inboxReducer } });
  const first = store.dispatch(fetchInbox());
  store.dispatch(fetchInbox());
  store.dispatch(fetchInbox());
  expect(notificationsApi.list).toHaveBeenCalledTimes(1);
  expect(store.getState().inbox.inFlight).toBe(true);
  answer({ items: [], unread: 2 });
  await first;
  expect(store.getState().inbox).toMatchObject({ inFlight: false, unread: 2 });

  notificationsApi.list.mockRejectedValueOnce(new Error("503"));
  await store.dispatch(fetchInbox());
  expect(notificationsApi.list).toHaveBeenCalledTimes(2);
  expect(store.getState().inbox.inFlight).toBe(false);
});
