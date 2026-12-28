// @vitest-environment jsdom
import { it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { coursesApi } from "../../../../api/coursesApi";
import CoursesTrouble from "./CoursesTrouble";

// The admin's "courses that need attention" (PRD ADM-9).

vi.mock("../../../../api/coursesApi", () => ({ coursesApi: { getAll: vi.fn() } }));
beforeEach(() => vi.clearAllMocks());

const FINE = { id: 1, title: "גמרא", is_active: true, lecturer_id: 2, media_count: 3, pending_join_count: 0 };
const show = () => render(<MemoryRouter><CoursesTrouble /></MemoryRouter>);

it("names each course with what is wrong, as a link to where it is put right", async () => {
  coursesApi.getAll.mockResolvedValue([
    FINE,
    { ...FINE, id: 2, title: "הלכה", lecturer_id: null, media_count: 0 },
    { ...FINE, id: 3, title: "מוסר", pending_join_count: 2, oldest_join_request_at: "2026-01-01T10:00:00Z" },
  ]);
  show();
  expect(await screen.findByRole("link", { name: "הלכה" })).toHaveAttribute("href", "/my-courses/2");
  expect(screen.getByText("ללא מרצה")).toBeInTheDocument();
  expect(screen.getByText("ללא שיעורים")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "מוסר" })).toHaveAttribute("href", "/my-courses/3?requests=1");
  expect(screen.queryByText("גמרא")).toBeNull();
});

it("says so when nothing is wrong, and when it could not be read", async () => {
  coursesApi.getAll.mockResolvedValue([FINE]);
  const { unmount } = show();
  expect(await screen.findByText(/לכל הקורסים יש מרצה/)).toBeInTheDocument();
  unmount();
  coursesApi.getAll.mockRejectedValue(new Error("x"));
  show();
  expect(await screen.findByText("לא ניתן לטעון את מצב הקורסים.")).toBeInTheDocument();
});
