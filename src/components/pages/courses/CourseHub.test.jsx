// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import authReducer from "../../../store/slicesAndThunks/authSlice/authSlice";
import coursesReducer from "../../../store/slicesAndThunks/coursesSlice/coursesSlice";
import usersReducer from "../../../store/slicesAndThunks/usersSlice/usersSlice";
import uiReducer from "../../../store/slicesAndThunks/uiSlice";
import notificationReducer from "../../../store/slicesAndThunks/snackbarSlice";
import { coursesApi } from "../../../api/coursesApi";
import { AdminViewContext } from "../../layout/adminView";
import CourseTrackPage from "./CourseTrackPage";

// Running a course from its own page (PRD CRS-7..10), as each role meets it. The
// API is the only thing replaced; `canArrange` is the server's answer to
// "is this course yours to manage".

vi.mock("../../../api/coursesApi", () => ({
  coursesApi: {
    getLessons: vi.fn(), getReport: vi.fn(), getAll: vi.fn(), getStudents: vi.fn(), getJoinRequests: vi.fn(),
    createJoinCode: vi.fn(), update: vi.fn(), removeLesson: vi.fn(), announce: vi.fn(), unenroll: vi.fn(),
    remove: vi.fn(), getAddableLessons: vi.fn(), addLessons: vi.fn(),
  },
}));
vi.mock("../../../api/usersApi", () => ({ usersApi: { getAll: vi.fn().mockResolvedValue([]) } }));
const upload = vi.hoisted(() => ({ props: null }));
vi.mock("../../features/UploadMedia/UploadMedia", () => ({
  default: (props) => {
    upload.props = props;
    return props.open ? <div data-testid="upload" /> : null;
  },
}));

const STUDENT = { id: 7, display_name: "משה", role: "student" };
const LECTURER = { id: 2, display_name: "הרב לוי", role: "lecturer" };
const ADMIN = { id: 1, display_name: "המנהל", role: "admin" };

const LESSON = { id: 21, title: "פתיחה", media_type: "audio", duration_seconds: 600, completed_at: null };
const ROW = {
  id: 4, title: "גמרא", description: "מסכת שבת", lecturer_id: 2, lecturer_name: "הרב לוי", is_active: true,
  student_count: 2, media_count: 1, join_code: "ABC234", pending_join_count: 1,
};
const track = (canArrange, over = {}) => ({
  course: { id: 4, title: "גמרא", lecturer_id: 2, lecturer_name: "הרב לוי", is_active: true },
  lessons: [LESSON],
  summary: { total: 1, completed: 0, nextId: 21 },
  canArrange,
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  coursesApi.getLessons.mockResolvedValue(track(true));
  coursesApi.getReport.mockResolvedValue({ lessons: [], students: [] });
  coursesApi.getAll.mockResolvedValue([ROW]);
  coursesApi.getStudents.mockResolvedValue([{ id: 7, display_name: "משה", email: "m@x.co" }]);
  coursesApi.getJoinRequests.mockResolvedValue([{ id: 31, user_id: 8, display_name: "דנה", email: "d@x.co", created_at: "2026-12-01T10:00:00Z" }]);
});

const renderHub = (user, { adminView = true, at = "/my-courses/4" } = {}) => {
  const store = configureStore({
    reducer: { auth: authReducer, courses: coursesReducer, users: usersReducer, ui: uiReducer, notification: notificationReducer },
  });
  store.dispatch({ type: "auth/login/fulfilled", payload: { user } });
  render(
    <Provider store={store}>
      <AdminViewContext.Provider value={{ enabled: adminView, toggle: () => {} }}>
        <MemoryRouter initialEntries={[at]}>
          <Routes><Route path="/my-courses/:id" element={<CourseTrackPage />} /></Routes>
        </MemoryRouter>
      </AdminViewContext.Provider>
    </Provider>
  );
  return store;
};
const button = (name) => screen.queryByRole("button", { name });
const CONTROLS = ["עריכה", "הודעה לתלמידים", "סגירת הקורס", "הוספת שיעור", "הוצאת פתיחה מהקורס"];

describe("who sees the controls", () => {
  it.each([
    ["the course's lecturer", LECTURER, true],
    ["the course's lecturer with the admin view off", LECTURER, false],
    ["an admin", ADMIN, true],
  ])("%s", async (_who, user, adminView) => {
    renderHub(user, { adminView });
    expect(await screen.findByRole("button", { name: "עריכה" })).toBeInTheDocument();
    for (const name of CONTROLS) expect(button(name), name).not.toBeNull();
    expect(await screen.findByTestId("join-code")).toHaveTextContent("ABC234");
    expect(await screen.findByText("משה")).toBeInTheDocument();
    // Taught already: no first steps.
    expect(screen.queryByText("הצעדים הראשונים בקורס")).toBeNull();
  });

  it.each([
    ["a student", STUDENT, false, true],
    ["a lecturer in a colleague's course", LECTURER, false, true],
    ["an admin with the admin view off", ADMIN, true, false],
  ])("not %s — and nothing is asked for", async (_who, user, canArrange, adminView) => {
    coursesApi.getLessons.mockResolvedValue(track(canArrange));
    renderHub(user, { adminView });
    expect(await screen.findByRole("button", { name: "פתיחה" })).toBeInTheDocument();
    for (const name of CONTROLS) expect(button(name), name).toBeNull();
    for (const read of ["getAll", "getStudents", "getJoinRequests", "getReport"]) expect(coursesApi[read], read).not.toHaveBeenCalled();
  });
});

describe("a course that is not there", () => {
  it.each([404, 400])("says so for %i", async (status) => {
    coursesApi.getLessons.mockRejectedValue(Object.assign(new Error("x"), { response: { status } }));
    renderHub(STUDENT);
    expect(await screen.findByText(/הקורס לא נמצא/)).toBeInTheDocument();
  });

  it("and does not say so when the server is away", async () => {
    coursesApi.getLessons.mockRejectedValue(new Error("network"));
    renderHub(STUDENT);
    expect(await screen.findByText("לא ניתן לטעון את הקורס כרגע.")).toBeInTheDocument();
  });
});

describe("a new course", () => {
  beforeEach(() => {
    coursesApi.getLessons.mockResolvedValue(track(true, { lessons: [], summary: { total: 0, completed: 0, nextId: null } }));
    coursesApi.getAll.mockResolvedValue([{ ...ROW, student_count: 0, media_count: 0, join_code: null, pending_join_count: 0 }]);
    coursesApi.getStudents.mockResolvedValue([]);
    coursesApi.getJoinRequests.mockResolvedValue([]);
  });

  it("offers three first steps, and each does what it says", async () => {
    const user = userEvent.setup();
    coursesApi.createJoinCode.mockResolvedValue({ joinCode: "NEW234" });
    renderHub(LECTURER);
    const steps = within(await screen.findByRole("region", { name: "הצעדים הראשונים בקורס" }));
    expect(steps.getAllByRole("listitem")).toHaveLength(3);
    // Nobody to write to yet.
    expect(button("הודעה לתלמידים")).toBeNull();
    // Each offered once: the sections below wait until the steps do not.
    for (const name of ["הוספת שיעור", "יצירת קוד"]) expect(screen.getAllByRole("button", { name })).toHaveLength(1);

    await user.click(steps.getByRole("button", { name: "יצירת קוד" }));
    expect(coursesApi.createJoinCode).toHaveBeenCalledWith(4);
    expect(await steps.findByLabelText("בוצע")).toBeInTheDocument();

    await user.click(steps.getByRole("button", { name: "הוספת שיעור" }));
    expect(await screen.findByTestId("upload")).toBeInTheDocument();
    // Filed in this course without being asked, and the page reads itself again.
    expect(upload.props.courseId).toBe(4);
    coursesApi.getLessons.mockResolvedValue(track(true));
    upload.props.onUploaded({ id: 21 });
    expect(await screen.findByRole("button", { name: "פתיחה" })).toBeInTheDocument();
  });
});

describe("what the lecturer does here", () => {
  it("edits the course, and the page says the new name", async () => {
    const user = userEvent.setup();
    coursesApi.update.mockResolvedValue({ ...ROW, title: "גמרא ב" });
    renderHub(LECTURER);
    await user.click(await screen.findByRole("button", { name: "עריכה" }));
    const dialog = within(await screen.findByRole("dialog"));
    // Only an admin hands a course to somebody.
    expect(dialog.queryByLabelText("מרצה אחראי")).toBeNull();
    await user.type(dialog.getByLabelText(/שם הקורס/), " ב");
    await user.click(dialog.getByRole("button", { name: "שמירה" }));
    expect(coursesApi.update).toHaveBeenCalledWith(4, { title: "גמרא ב", description: "מסכת שבת" });
    expect(await screen.findByRole("heading", { level: 1, name: "קורס גמרא ב" })).toBeInTheDocument();
  });

  it("closes the course after a question, and can open it again", async () => {
    const user = userEvent.setup();
    coursesApi.update.mockImplementation(async (_id, { isActive }) => ({ ...ROW, is_active: isActive }));
    renderHub(LECTURER);
    await user.click(await screen.findByRole("button", { name: "סגירת הקורס" }));
    expect(coursesApi.update).not.toHaveBeenCalled();
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "סגירת הקורס" }));
    expect(await screen.findByRole("button", { name: "פתיחה מחדש" })).toBeInTheDocument();
    expect(coursesApi.update).toHaveBeenCalledWith(4, { isActive: false });
    // A closed course takes no new lessons.
    expect(button("הוספת שיעור")).toBeNull();
  });

  it("takes a lesson out only after saying it becomes a draft", async () => {
    const user = userEvent.setup();
    coursesApi.removeLesson.mockResolvedValue(undefined);
    renderHub(LECTURER);
    await user.click(await screen.findByRole("button", { name: "הוצאת פתיחה מהקורס" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText(/יחזור לטיוטה/)).toBeInTheDocument();
    expect(coursesApi.removeLesson).not.toHaveBeenCalled();
    coursesApi.getLessons.mockResolvedValue(track(true, { lessons: [], summary: { total: 0, completed: 0, nextId: null } }));
    await user.click(dialog.getByRole("button", { name: "הוצאה" }));
    expect(coursesApi.removeLesson).toHaveBeenCalledWith(4, 21);
    await waitFor(() => expect(button("פתיחה")).toBeNull());
  });

  it("writes to the whole course once, and keeps the words when it fails", async () => {
    const user = userEvent.setup();
    coursesApi.announce.mockRejectedValueOnce(new Error("500")).mockResolvedValueOnce({ sent: 2 });
    const store = renderHub(LECTURER);
    await user.click(await screen.findByRole("button", { name: "הודעה לתלמידים" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText(/תגיע ל-2 תלמידים/)).toBeInTheDocument();
    const send = dialog.getByRole("button", { name: "שליחה" });
    expect(send).toBeDisabled();
    await user.type(dialog.getByLabelText("תוכן ההודעה"), "אין שיעור מחר");
    await user.click(send);
    await waitFor(() => expect(store.getState().notification.severity).toBe("error"));
    expect(dialog.getByLabelText("תוכן ההודעה")).toHaveValue("אין שיעור מחר");
    await user.click(dialog.getByRole("button", { name: "שליחה" }));
    expect(coursesApi.announce).toHaveBeenLastCalledWith(4, "אין שיעור מחר");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

// Where a join request's notification leads.
describe("the link to a course's requests", () => {
  const at = "/my-courses/4?requests=1";
  it.each([
    ["its lecturer", LECTURER, true],
    ["an admin", ADMIN, true],
    ["an admin with the admin view off", ADMIN, false],
  ])("opens them for %s", async (_who, user, adminView) => {
    renderHub(user, { at, adminView });
    const dialog = within(await screen.findByRole("dialog"));
    expect(await dialog.findByText("דנה")).toBeInTheDocument();
  });

  it("opens nothing for a student", async () => {
    coursesApi.getLessons.mockResolvedValue(track(false));
    renderHub(STUDENT, { at });
    await screen.findByRole("button", { name: "פתיחה" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(coursesApi.getJoinRequests).not.toHaveBeenCalled();
  });
});

describe("students who stopped", () => {
  it("are found by a switch on the report", async () => {
    const user = userEvent.setup();
    const now = new Date().toISOString();
    const long = "2026-01-01T10:00:00Z";
    const student = (id, display_name, lastActivity) => ({ id, display_name, email: "", is_active: true, enrolled_at: long, completed: 0, started: 0, lastActivity, cells: {} });
    coursesApi.getReport.mockResolvedValue({
      lessons: [{ id: 21, title: "פתיחה", completedBy: 0, is_published: true, created_at: long }],
      students: [student(7, "ראובן", long), student(8, "שמעון", now)],
    });
    coursesApi.getStudents.mockResolvedValue([]);
    renderHub(LECTURER);
    await user.click(await screen.findByRole("button", { name: "נתקעו (1)" }));
    expect(screen.getByText("ראובן")).toBeInTheDocument();
    expect(screen.queryByText("שמעון")).toBeNull();
  });
});

describe("deleting a course from its page", () => {
  const EMPTY = { ...ROW, student_count: 0, media_count: 0, pending_join_count: 0 };
  beforeEach(() => {
    coursesApi.getLessons.mockResolvedValue(track(true, { lessons: [], summary: { total: 0, completed: 0, nextId: null } }));
    coursesApi.getAll.mockResolvedValue([EMPTY]);
    coursesApi.getStudents.mockResolvedValue([]);
  });

  it("is offered only while nobody and nothing is in it", async () => {
    coursesApi.getAll.mockResolvedValue([ROW]);
    renderHub(LECTURER);
    expect(await screen.findByRole("button", { name: "סגירת הקורס" })).toBeInTheDocument();
    expect(button("מחיקה")).toBeNull();
  });

  it("asks first, and deletes", async () => {
    coursesApi.remove.mockResolvedValue(undefined);
    const store = renderHub(LECTURER);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "מחיקה" }));
    expect(coursesApi.remove).not.toHaveBeenCalled();
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "מחיקה" }));
    await waitFor(() => expect(coursesApi.remove).toHaveBeenCalledWith(4));
    await waitFor(() => expect(store.getState().courses.items).toEqual([]));
  });

  it("offers closing instead when somebody joined meanwhile", async () => {
    coursesApi.getAll.mockResolvedValueOnce([EMPTY]).mockResolvedValue([ROW]);
    coursesApi.remove.mockRejectedValue(Object.assign(new Error("x"), { response: { status: 409, data: { code: "COURSE_NOT_EMPTY", message: "x" } } }));
    coursesApi.update.mockResolvedValue({ ...ROW, is_active: false });
    renderHub(LECTURER);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "מחיקה" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "מחיקה" }));
    expect(await screen.findByText(/רק מנהל האתר יכול למחוק/)).toBeInTheDocument();
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "סגירת הקורס" }));
    await waitFor(() => expect(coursesApi.update).toHaveBeenCalledWith(4, { isActive: false }));
  });
});

describe("lessons from the archive", () => {
  const FOUND = [
    { id: 51, title: "ברכות א", media_type: "audio", duration_seconds: 600, creator_name: "הרב לוי", is_published: true },
    { id: 52, title: "ברכות ב", media_type: "text", duration_seconds: null, creator_name: "כללי", is_published: false },
  ];
  beforeEach(() => coursesApi.getAddableLessons.mockResolvedValue({ items: FOUND, hasMore: false }));
  const open = async (user) => user.click(await screen.findByRole("button", { name: "מהארכיון" }));

  it("several are ticked and added at once, and the page reads itself again", async () => {
    coursesApi.addLessons.mockResolvedValue({ added: 2, skipped: 0 });
    const store = renderHub(LECTURER);
    const user = userEvent.setup();
    await open(user);
    await user.click(await screen.findByRole("checkbox", { name: "ברכות א" }));
    await user.click(screen.getByRole("checkbox", { name: "ברכות ב" }));
    const reads = coursesApi.getLessons.mock.calls.length;
    await user.click(screen.getByRole("button", { name: "הוספת שני שיעורים" }));
    expect(coursesApi.addLessons).toHaveBeenCalledWith(4, [51, 52]);
    await waitFor(() => expect(store.getState().notification.message).toBe("שני שיעורים נוספו לקורס."));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(coursesApi.getLessons.mock.calls.length).toBeGreaterThan(reads);
  });

  it("what was ticked stays ticked through a search, and through a failure", async () => {
    coursesApi.addLessons.mockRejectedValue(new Error("down"));
    const store = renderHub(LECTURER);
    const user = userEvent.setup();
    await open(user);
    await user.click(await screen.findByRole("checkbox", { name: "ברכות א" }));
    coursesApi.getAddableLessons.mockResolvedValue({ items: [], hasMore: false });
    await user.type(within(screen.getByRole("dialog")).getByRole("textbox"), "שבת");
    expect(await screen.findByText("לא נמצא שיעור מתאים.")).toBeInTheDocument();
    expect(coursesApi.getAddableLessons).toHaveBeenLastCalledWith(4, "שבת");
    await user.click(screen.getByRole("button", { name: "הוספת שיעור אחד" }));
    await waitFor(() => expect(store.getState().notification.severity).toBe("error"));
    expect(screen.getByRole("button", { name: "הוספת שיעור אחד" })).toBeEnabled();
  });
});
