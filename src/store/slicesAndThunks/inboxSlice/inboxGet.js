import { createApiThunk } from "../../createApiThunk";
import { notificationsApi } from "../../../api/notificationsApi";

// Polled by the navbar. Silent on failure — it is not in the toast middleware's
// list, deliberately: a dropped connection would otherwise say so once a minute
// about a bell nobody asked to look at.
// Never two at once (QA 2026-11-29 §8): the minute's poll, the tab coming back
// into view and opening the bell can all fall while a slow answer is on its
// way, and each used to send a request of its own.
export const fetchInbox = createApiThunk("inbox/fetch", "Failed to fetch notifications", async () => {
  return await notificationsApi.list();
}, {
  condition: (_, { getState }) => !getState().inbox?.inFlight,
});
