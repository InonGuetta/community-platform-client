// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import authReducer from "../../../store/slicesAndThunks/authSlice/authSlice";
import coursesReducer from "../../../store/slicesAndThunks/coursesSlice/coursesSlice";
import usersReducer from "../../../store/slicesAndThunks/usersSlice/usersSlice";
import notificationReducer from "../../../store/slicesAndThunks/snackbarSlice";
import { notificationMiddleware } from "../../../store/middleware/notificationMiddleware";
import { coursesApi } from "../../../api/coursesApi";
import { usersApi } from "../../../api/usersApi";
import { AdminViewContext } from "../../layout/adminView";
import MyCoursesPage from "./MyCoursesPage";

// "הקורסים שלי" for each role: a student sees what they are enrolled in; a
// lecturer always sees what they teach as well; an admin does while "תצוגת
// מנהל" is on. The API is the only thing replaced.

vi.mock("../../../api/coursesApi", () => ({
  coursesApi: {
    getAll: vi.fn(),
    getMine: vi.fn(),
    getMyJoinRequests: vi.fn(),
    getJoinRequests: vi.fn(),
    decideJoinRequest: vi.fn(),
    getStudents: vi.fn(),
    getMyStudents: vi.fn(),
    create: vi.fn(),
  },
}));
vi.mock("../../../api/usersApi", () => ({ usersApi: { getAll: vi.fn() } }));

const STUDENT = { id: 7, display_name: "משה", role: "student" };
const LECTURER = { id: 2, display_name: "הרב לוי", role: "lecturer" };
const ADMIN = { id: 1, display_name: "המנהל", role: "admin" };

const course = (id, title, lecturer_id, over = {}) => ({
  id, title, lecturer_id, lecturer_name: `מרצה ${lecturer_id}`, is_active: true, student_count: 3, media_count: 2, ...over,
});

const CATALOGUE = [
  course(10, "גמרא", 2, { pending_join_count: 2, join_code: "ABC234" }),
  course(11, "הלכה", 5),
  course(12, "מוסר", 1, { pending_join_count: 0, join_code: null }),
  course(13, "ללא מרצה בכלל", null),
];

const TEACHING = "קורסים שאני מלמד";
const LEARNING = "קורסים שאני לומד";
const NEW = "קורס חדש";
const JOIN = "הצטרפות לקורס";

beforeEach(() => {
  vi.clearAllMocks();
  coursesApi.getAll.mockResolvedValue(CATALOGUE);
  coursesApi.getMine.mockResolvedValue([]);
  coursesApi.getMyStudents.mockResolvedValue([]);
  coursesApi.getMyJoinRequests.mockResolvedValue([]);
  coursesApi.getJoinRequests.mockResolvedValue([]);
  usersApi.getAll.mockResolvedValue([
    { ...ADMIN, is_active: true },
    { id: 5, display_name: "הרב כהן", role: "lecturer", is_active: true },
    { id: 6, display_name: "מרצה לשעבר", role: "lecturer", is_active: false },
    { ...STUDENT, is_active: true },
  ]);
});

const Address = () => <div data-testid="address">{useLocation().search}</div>;

const renderAs = (user, { adminView = true, path = "/my-courses" } = {}) => {
  const store = configureStore({
    reducer: { auth: authReducer, courses: coursesReducer, users: usersReducer, notification: notificationReducer },
    middleware: (defaults) => defaults().concat(notificationMiddleware),
  });
  store.dispatch({ type: "auth/login/fulfilled", payload: { user } });
  render(
    <Provider store={store}>
      <AdminViewContext.Provider value={{ enabled: adminView, toggle: () => {} }}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/my-courses" element={<><MyCoursesPage /><Address /></>} />
          </Routes>
        </MemoryRouter>
      </AdminViewContext.Provider>
    </Provider>
  );
  return store;
};

const teachingSection = async () => (await screen.findByRole("heading", { name: TEACHING })).parentElement;

const expectStudentPage = async () => {
  expect(await screen.findByText("עדיין אין קורסים")).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: TEACHING })).toBeNull();
  expect(screen.queryByRole("heading", { name: LEARNING })).toBeNull();
  expect(screen.queryByRole("button", { name: NEW })).toBeNull();
  expect(screen.getAllByRole("button", { name: JOIN })[0]).toHaveClass("MuiButton-contained");
  expect(coursesApi.getAll).not.toHaveBeenCalled();
};

describe("a student", () => {
  it("sees the page as it was: no teaching, no new course, no catalogue read", async () => {
    renderAs(STUDENT);
    await expectStudentPage();
  });

  it("is told when their courses could not be read, not that they have none", async () => {
    coursesApi.getMine.mockRejectedValueOnce(new Error("down"));
    renderAs(STUDENT);
    expect(await screen.findByText("לא ניתן לטעון את הקורסים כרגע.")).toBeInTheDocument();
    expect(screen.queryByText("עדיין אין קורסים")).toBeNull();
    coursesApi.getMine.mockResolvedValue([course(11, "הלכה", 5)]);
    await userEvent.setup().click(screen.getByRole("button", { name: "ניסיון חוזר" }));
    expect(await screen.findByText("קורס הלכה")).toBeInTheDocument();
  });

  it("sees which of their courses is closed, and can still open it", async () => {
    coursesApi.getMine.mockResolvedValue([course(11, "הלכה", 5, { is_active: false }), course(14, "עיון", 5)]);
    renderAs(STUDENT);
    const closed = await screen.findByRole("button", { name: /הלכה/ });
    expect(within(closed).getByText("סגור")).toBeInTheDocument();
    expect(screen.getAllByText("סגור")).toHaveLength(1);
  });

  it("opens no queue by typing its address", async () => {
    renderAs(STUDENT, { path: "/my-courses?requests=10" });
    await expectStudentPage();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(coursesApi.getJoinRequests).not.toHaveBeenCalled();
  });
});

describe("beside what they teach", () => {
  const others = () => screen.queryByRole("button", { name: /קורסים של מרצים אחרים/ });

  it("a lecturer finds their students, and colleagues' courses closed until asked for", async () => {
    coursesApi.getMyStudents.mockResolvedValue([{ id: 7, display_name: "משה", email: "m@x.co", courses: [{ id: 10, title: "גמרא" }] }]);
    renderAs(LECTURER);
    expect(await screen.findByText("משה")).toBeInTheDocument();
    expect(others()).toHaveAttribute("aria-expanded", "false");
    expect(others()).toHaveTextContent("(3)");
    expect(screen.queryByText("קורס הלכה")).toBeNull();
    await userEvent.setup().click(others());
    expect(others()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("קורס הלכה")).toBeInTheDocument();
  });

  it("a course the lecturer studies in is not among colleagues' as well", async () => {
    coursesApi.getMine.mockResolvedValue([course(11, "הלכה", 5)]);
    renderAs(LECTURER);
    await teachingSection();
    await waitFor(() => expect(others()).toHaveTextContent("(2)"));
  });

  it("an admin has all of them in course management, and no empty list of students", async () => {
    renderAs(ADMIN);
    await teachingSection();
    await waitFor(() => expect(coursesApi.getMyStudents).toHaveBeenCalled());
    expect(others()).toBeNull();
    expect(screen.queryByText("התלמידים שלי")).toBeNull();
  });

  it("a student has neither, and neither is asked for", async () => {
    renderAs(STUDENT);
    await expectStudentPage();
    expect(others()).toBeNull();
    expect(coursesApi.getMyStudents).not.toHaveBeenCalled();
  });
});

describe("a lecturer", () => {
  it("sees only the courses they teach, apart from those they study", async () => {
    coursesApi.getMine.mockResolvedValue([course(11, "הלכה", 5)]);
    renderAs(LECTURER);
    const teaching = await teachingSection();
    expect(await within(teaching).findByText("קורס גמרא")).toBeInTheDocument();
    for (const title of ["הלכה", "מוסר", "ללא מרצה בכלל"]) expect(within(teaching).queryByText(`קורס ${title}`)).toBeNull();
    expect(screen.getByRole("heading", { name: LEARNING })).toBeInTheDocument();
    expect(screen.getByText("קורס הלכה")).toBeInTheDocument();
  });

  it("has both sections and both buttons with nothing in them, whatever the admin view says", async () => {
    coursesApi.getAll.mockResolvedValue([]);
    renderAs(LECTURER, { adminView: false });
    expect(await screen.findByText("עדיין אין קורסים בהוראתך.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: LEARNING })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: NEW })).toHaveClass("MuiButton-contained");
    expect(screen.getAllByRole("button", { name: JOIN })[0]).toHaveClass("MuiButton-outlined");
  });

  it("is told when the list could not be read, not that it is empty", async () => {
    coursesApi.getAll.mockRejectedValue(new Error("down"));
    renderAs(LECTURER);
    expect(await screen.findByText("לא ניתן לטעון כרגע את הקורסים שבהוראתך.")).toBeInTheDocument();
  });

  it("follows the count of waiting requests to where they are answered", async () => {
    coursesApi.getJoinRequests.mockResolvedValue([
      { id: 31, user_id: 7, display_name: "דנה", email: "d@example.com", created_at: "2026-12-02T10:00:00Z" },
      { id: 32, user_id: 8, display_name: "יוסי", email: "y@example.com", created_at: "2026-12-02T11:00:00Z" },
    ]);
    coursesApi.decideJoinRequest.mockResolvedValue({});
    coursesApi.getStudents.mockResolvedValue([{ id: 7 }]);
    renderAs(LECTURER);
    const user = userEvent.setup();

    const link = await screen.findByRole("link", { name: "2 בקשות הצטרפות" });
    expect(link).toHaveAttribute("href", "/my-courses?requests=10");
    await user.click(link);

    const dialog = await screen.findByRole("dialog");
    expect(coursesApi.getJoinRequests).toHaveBeenCalledWith(10);
    const dana = (await within(dialog).findByText("דנה")).closest("div").parentElement;
    await user.click(within(dana).getByRole("button", { name: "אישור" }));
    expect(coursesApi.decideJoinRequest).toHaveBeenCalledWith(10, 31, true);

    await user.click(within(dialog).getByRole("button", { name: "סגירת החלון" }));
    expect(await screen.findByRole("link", { name: "בקשת הצטרפות אחת" })).toBeInTheDocument();
    expect(screen.getByTestId("address")).toHaveTextContent(/^$/);
  });

  it("opens no queue of a colleague's course by typing its address", async () => {
    renderAs(LECTURER, { path: "/my-courses?requests=11" });
    await screen.findByText("קורס גמרא");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(coursesApi.getJoinRequests).not.toHaveBeenCalled();
  });

  it("opens a course with no choice of lecturer, and it joins the list", async () => {
    coursesApi.create.mockResolvedValue(course(20, "תנ״ך", 2, { pending_join_count: 0 }));
    renderAs(LECTURER);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: NEW }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).queryByLabelText("מרצה אחראי")).toBeNull();
    await user.type(within(dialog).getByLabelText(/^שם הקורס/), "תנ״ך");
    await user.click(within(dialog).getByRole("button", { name: "שמירה" }));

    expect(coursesApi.create).toHaveBeenCalledWith({ title: "תנ״ך", description: "" });
    expect(await within(await teachingSection()).findByText("קורס תנ״ך")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(usersApi.getAll).not.toHaveBeenCalled();
  });

  it("keeps the form, and says so, when the course was not created", async () => {
    coursesApi.create.mockRejectedValue(new Error("down"));
    const store = renderAs(LECTURER);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: NEW }));
    await user.type(screen.getByLabelText(/^שם הקורס/), "תנ״ך");
    await user.click(screen.getByRole("button", { name: "שמירה" }));
    await waitFor(() => expect(store.getState().notification).toMatchObject({ message: "יצירת הקורס נכשלה", severity: "error" }));
    expect(screen.getByLabelText(/^שם הקורס/)).toHaveValue("תנ״ך");
  });
});

describe("an admin", () => {
  it("sees the courses they teach, not every course they may manage", async () => {
    renderAs(ADMIN);
    const teaching = await teachingSection();
    expect(await within(teaching).findByText("קורס מוסר")).toBeInTheDocument();
    expect(within(teaching).queryByText("קורס גמרא")).toBeNull();
    // Nobody waits: said, but not as something to press.
    expect(within(teaching).getByText("אין בקשות הצטרפות")).toBeInTheDocument();
    expect(within(teaching).queryByRole("link", { name: "אין בקשות הצטרפות" })).toBeNull();
  });

  it("sees the student's page with the admin view off", async () => {
    renderAs(ADMIN, { adminView: false });
    await expectStudentPage();
  });

  it("is the default lecturer of a new course", async () => {
    coursesApi.create.mockResolvedValue(course(21, "עיון", 1));
    renderAs(ADMIN);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: NEW }));
    expect(screen.getByLabelText("מרצה אחראי")).toHaveTextContent("המנהל");
    await user.type(screen.getByLabelText(/^שם הקורס/), "עיון");
    await user.click(screen.getByRole("button", { name: "שמירה" }));
    expect(coursesApi.create).toHaveBeenCalledWith({ title: "עיון", description: "", lecturerId: 1 });
  });

  it("may choose another active lecturer, and is told whose the course is", async () => {
    coursesApi.create.mockResolvedValue(course(22, "עיון", 5, { lecturer_name: "הרב כהן" }));
    const store = renderAs(ADMIN);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: NEW }));
    await user.type(screen.getByLabelText(/^שם הקורס/), "עיון");
    await waitFor(() => expect(store.getState().users.items).toHaveLength(4));
    await user.click(screen.getByLabelText("מרצה אחראי"));
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["ללא מרצה", "המנהל", "הרב כהן"]);
    await user.click(screen.getByRole("option", { name: "הרב כהן" }));
    await user.click(screen.getByRole("button", { name: "שמירה" }));

    expect(coursesApi.create).toHaveBeenCalledWith(expect.objectContaining({ lecturerId: 5 }));
    await waitFor(() => expect(store.getState().notification.message).toBe("הקורס נוצר ושויך להרב כהן"));
    expect(within(await teachingSection()).queryByText("קורס עיון")).toBeNull();
  });
});
