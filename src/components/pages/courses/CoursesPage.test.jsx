// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "../../../store/slicesAndThunks/authSlice/authSlice";
import coursesReducer from "../../../store/slicesAndThunks/coursesSlice/coursesSlice";
import usersReducer from "../../../store/slicesAndThunks/usersSlice/usersSlice";
import notificationReducer from "../../../store/slicesAndThunks/snackbarSlice";
import { notificationMiddleware } from "../../../store/middleware/notificationMiddleware";
import { coursesApi } from "../../../api/coursesApi";
import CoursesPage from "./CoursesPage";

// Every course, as an admin manages them; a confirmation before anybody is
// removed from a course (ROST-8). A lecturer runs theirs from MyCoursesPage and
// the course's own page (CourseHub.test). The API is the only thing replaced.

vi.mock("../../../api/coursesApi", () => ({
  coursesApi: {
    getAll: vi.fn(),
    getStudents: vi.fn(),
    unenroll: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    create: vi.fn(),
    searchEnrollable: vi.fn(),
    // An open course of one's own shows its join-code panel (ROST-9), which
    // reads the course's queue.
    getJoinRequests: vi.fn(),
  },
}));

const ADMIN = { id: 1, display_name: "מנהל", role: "admin" };

const COURSES = [
  { id: 10, title: "גמרא", lecturer_id: 2, lecturer_name: "הרב לוי", is_active: true, student_count: 1, media_count: 0 },
  { id: 11, title: "הלכה", lecturer_id: 5, lecturer_name: "הרב כהן", is_active: true, student_count: 3, media_count: 2 },
];

const STUDENT = { id: 7, display_name: "משה", email: "m@example.com", is_active: true, enrolled_at: "2026-10-01T10:00:00Z" };

beforeEach(() => {
  vi.clearAllMocks();
  coursesApi.getAll.mockResolvedValue(COURSES);
  coursesApi.getStudents.mockResolvedValue([STUDENT]);
  coursesApi.getJoinRequests.mockResolvedValue([]);
  coursesApi.unenroll.mockResolvedValue(undefined);
});

const renderPage = (user = ADMIN) => {
  const store = configureStore({
    reducer: { auth: authReducer, courses: coursesReducer, users: usersReducer, notification: notificationReducer },
    middleware: (defaults) => defaults().concat(notificationMiddleware),
  });
  store.dispatch({ type: "auth/login/fulfilled", payload: { user } });
  render(
    <Provider store={store}>
      {/* Each course links to its own page (PRD CRS-1). */}
      <MemoryRouter>
        <CoursesPage />
      </MemoryRouter>
    </Provider>
  );
  return store;
};

it("shows every course, whoever teaches it", async () => {
  renderPage();
  expect(await screen.findByText("קורס גמרא")).toBeInTheDocument();
  expect(screen.getByText("קורס הלכה")).toBeInTheDocument();
});

it("asks before removing a student, and removes only on confirmation", async () => {
  const user = userEvent.setup();
  renderPage();
  await user.click(await screen.findByText("קורס גמרא"));
  const chip = (await screen.findByText("משה")).closest(".MuiChip-root");
  await user.click(within(chip).getByTestId("CancelIcon"));

  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText(/הגישה לשיעורי הקורס תיחסם מיד/)).toBeTruthy();
  expect(coursesApi.unenroll).not.toHaveBeenCalled();

  await user.click(within(dialog).getByRole("button", { name: "ביטול" }));
  expect(coursesApi.unenroll).not.toHaveBeenCalled();

  await user.click(within(chip).getByTestId("CancelIcon"));
  await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "הסרה" }));
  await waitFor(() => expect(coursesApi.unenroll).toHaveBeenCalledWith(10, 7));
});

it("offers a CSV export of a roster that has students", async () => {
  const user = userEvent.setup();
  renderPage();
  await user.click(await screen.findByText("קורס גמרא"));
  await screen.findByText("משה");
  expect(screen.getByRole("button", { name: /ייצוא ל.CSV/ })).toBeTruthy();
});

const askDelete = async (user) => {
  await screen.findByText("קורס גמרא");
  await user.click(screen.getAllByRole("button", { name: "מחיקה" })[0]);
  return screen.findByRole("dialog");
};

describe("deleting a course", () => {
  it("tells an admin what is in it and what happens to that, before deleting", async () => {
    coursesApi.remove.mockResolvedValue(undefined);
    coursesApi.getAll.mockResolvedValue([{ ...COURSES[0], student_count: 4, media_count: 2 }]);
    const store = renderPage(ADMIN);
    const user = userEvent.setup();
    const dialog = await askDelete(user);
    expect(within(dialog).getByText("4 תלמידים")).toBeInTheDocument();
    expect(within(dialog).getByText("2 שיעורים")).toBeInTheDocument();
    expect(within(dialog).getByText(/השיעורים חוזרים לטיוטה/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "מחיקה" }));
    expect(coursesApi.remove).toHaveBeenCalledWith(10);
    await waitFor(() => expect(store.getState().notification.message).toBe("הקורס נמחק"));
    expect(store.getState().courses.items).toEqual([]);
  });

  it("keeps the dialog and says so when the delete failed", async () => {
    coursesApi.remove.mockRejectedValue(new Error("down"));
    const store = renderPage(ADMIN);
    const user = userEvent.setup();
    const dialog = await askDelete(user);
    await user.click(within(dialog).getByRole("button", { name: "מחיקה" }));
    await waitFor(() => expect(store.getState().notification).toMatchObject({ severity: "error", message: "מחיקת הקורס נכשלה" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

it("asks before closing a course, and reopens a closed one", async () => {
  coursesApi.update.mockImplementation(async (id, { isActive }) => ({ ...COURSES[0], is_active: isActive }));
  const store = renderPage();
  const user = userEvent.setup();
  await user.click(await screen.findByText("קורס גמרא"));
  await user.click(await screen.findByRole("button", { name: "סגירת הקורס" }));
  expect(coursesApi.update).not.toHaveBeenCalled();
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText(/ימשיכו לשמוע את השיעורים/)).toBeInTheDocument();
  await user.click(within(dialog).getByRole("button", { name: "סגירת הקורס" }));

  // The lecturer is told the code they hand out no longer works.
  expect(await screen.findByText(/הקורס סגור, ולכן אי אפשר להצטרף/)).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await user.click(screen.getByRole("button", { name: "פתיחה מחדש" }));
  expect(coursesApi.update).toHaveBeenLastCalledWith(10, { isActive: true });
  await waitFor(() => expect(store.getState().notification.message).toBe("הקורס נפתח מחדש"));
});

it("says the list could not be read, and reads it again", async () => {
  coursesApi.getAll.mockRejectedValueOnce(new Error("down"));
  renderPage();
  expect(await screen.findByText("לא ניתן לטעון את הקורסים כרגע.")).toBeInTheDocument();
  expect(screen.queryByText("עדיין לא הוגדרו קורסים")).toBeNull();
  await userEvent.setup().click(screen.getByRole("button", { name: "ניסיון חוזר" }));
  expect(await screen.findByText("קורס גמרא")).toBeInTheDocument();
});

describe("opening a course", () => {
  const newCourse = () => screen.getByRole("button", { name: "קורס חדש" });

  it("starts from an empty form each time", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("קורס גמרא");
    await user.click(newCourse());
    await user.type(within(screen.getByRole("dialog")).getByLabelText(/שם הקורס/), "טיוטה");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "ביטול" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user.click(newCourse());
    expect(within(screen.getByRole("dialog")).getByLabelText(/שם הקורס/)).toHaveValue("");
  });

  it("puts an admin's course in their own name unless they choose otherwise", async () => {
    const user = userEvent.setup();
    coursesApi.create.mockResolvedValue({ id: 12, title: "חדש", lecturer_id: 1 });
    renderPage(ADMIN);
    await screen.findByText("קורס גמרא");
    await user.click(newCourse());
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByLabelText("מרצה אחראי")).toHaveTextContent("מנהל");
    await user.type(dialog.getByLabelText(/שם הקורס/), "חדש");
    await user.click(dialog.getByRole("button", { name: "שמירה" }));
    await waitFor(() => expect(coursesApi.create).toHaveBeenCalledWith({ title: "חדש", description: "", lecturerId: 1 }));
  });
});

describe("finding a course", () => {
  const LIST = [
    { ...COURSES[0], pending_join_count: 1, oldest_join_request_at: "2026-01-01T10:00:00Z" },
    { ...COURSES[1], lecturer_id: 2, is_active: false },
  ];
  beforeEach(() => coursesApi.getAll.mockResolvedValue(LIST));

  it("by its name or its lecturer's, and by what is waiting in it", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("קורס גמרא");
    const search = screen.getByRole("textbox", { name: "חיפוש קורס או מרצה" });
    await user.type(search, "כהן");
    expect(screen.queryByText("קורס גמרא")).toBeNull();
    expect(screen.getByText("קורס הלכה")).toBeInTheDocument();
    await user.clear(search);

    await user.click(screen.getByRole("button", { name: "עם בקשות" }));
    expect(screen.queryByText("קורס הלכה")).toBeNull();
    await user.click(screen.getByRole("button", { name: "סגורים" }));
    expect(screen.queryByText("קורס גמרא")).toBeNull();
    await user.type(search, "אין כזה");
    expect(screen.getByText("אין קורסים שמתאימים לחיפוש.")).toBeInTheDocument();
  });

  it("marks a request that has waited over a week", async () => {
    renderPage();
    expect(await screen.findByText(/בקשה ממתינה כבר \d+ ימים/)).toBeInTheDocument();
  });

  it("keeps the edit and delete buttons out of the header button", async () => {
    renderPage();
    await screen.findByText("קורס גמרא");
    expect(document.querySelectorAll(".MuiAccordionSummary-root button")).toHaveLength(0);
    expect(screen.getAllByRole("button", { name: "עריכה" })).toHaveLength(2);
  });
});
