// @vitest-environment jsdom
import { it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter } from "react-router-dom";
import authReducer from "../../../store/slicesAndThunks/authSlice/authSlice";
import coursesReducer from "../../../store/slicesAndThunks/coursesSlice/coursesSlice";
import sessionsReducer from "../../../store/slicesAndThunks/sessionsSlice/sessionsSlice";
import notificationReducer from "../../../store/slicesAndThunks/snackbarSlice";
import { coursesApi } from "../../../api/coursesApi";
import { sessionsApi } from "../../../api/sessionsApi";
import SessionsPage from "./SessionsPage";

// Opening a session: who is notified is chosen, never assumed (PRD D8).

vi.mock("../../../api/coursesApi", () => ({ coursesApi: { getAll: vi.fn() } }));
vi.mock("../../../api/sessionsApi", () => ({
  sessionsApi: { listActive: vi.fn(), listUpcoming: vi.fn(), create: vi.fn(), calendarUrl: () => "#" },
}));

const LECTURER = { id: 2, display_name: "הרב לוי", role: "lecturer" };

beforeEach(() => {
  vi.clearAllMocks();
  for (const read of Object.values(sessionsApi)) if (vi.isMockFunction(read)) read.mockResolvedValue([]);
  sessionsApi.create.mockResolvedValue({ id: 9, state: "active" });
});

const openDialog = async (user, courses) => {
  coursesApi.getAll.mockResolvedValue(courses);
  const store = configureStore({
    reducer: { auth: authReducer, courses: coursesReducer, sessions: sessionsReducer, notification: notificationReducer },
  });
  store.dispatch({ type: "auth/login/fulfilled", payload: { user: LECTURER } });
  render(<Provider store={store}><MemoryRouter><SessionsPage /></MemoryRouter></Provider>);
  await user.click(screen.getAllByRole("button", { name: "מפגש חדש" })[0]);
  return within(await screen.findByRole("dialog"));
};
const COURSE = { id: 4, title: "גמרא", lecturer_id: 2, is_active: true };

it("waits for the host to say who is notified", async () => {
  const user = userEvent.setup();
  const dialog = await openDialog(user, [COURSE]);
  const who = await dialog.findByLabelText(/מי יקבל התראה/);
  const submit = dialog.getByRole("button", { name: "יצירה והתחלה" });
  expect(submit).toBeDisabled();
  await user.click(who);
  await user.click(await screen.findByRole("option", { name: "גמרא" }));
  await user.click(submit);
  await waitFor(() => expect(sessionsApi.create).toHaveBeenCalledWith(expect.objectContaining({ courseId: 4 })));
});

it("sends 'all my students' as no course", async () => {
  const user = userEvent.setup();
  const dialog = await openDialog(user, [COURSE]);
  await user.click(await dialog.findByLabelText(/מי יקבל התראה/));
  await user.click(await screen.findByRole("option", { name: "כל התלמידים שלי" }));
  await user.click(dialog.getByRole("button", { name: "יצירה והתחלה" }));
  await waitFor(() => expect(sessionsApi.create).toHaveBeenCalledTimes(1));
  expect(sessionsApi.create.mock.calls[0][0]).not.toHaveProperty("courseId");
});

it("asks nothing of a host with no course", async () => {
  const user = userEvent.setup();
  const dialog = await openDialog(user, []);
  await waitFor(() => expect(dialog.getByRole("button", { name: "יצירה והתחלה" })).toBeEnabled());
  expect(dialog.queryByLabelText(/מי יקבל התראה/)).toBeNull();
});
