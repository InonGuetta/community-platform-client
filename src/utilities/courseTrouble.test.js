import { describe, it, expect } from "vitest";
import { coursesInTrouble, oldRequestDays } from "./courseTrouble";
import { isStuck } from "./courseReport";

const NOW = Date.parse("2026-12-28T10:00:00Z");
const ago = (days) => new Date(NOW - days * 24 * 60 * 60 * 1000).toISOString();

describe("a course waiting for somebody", () => {
  const fine = { id: 1, is_active: true, lecturer_id: 2, media_count: 3, pending_join_count: 0, oldest_join_request_at: null };

  it("counts a request as old only after a week", () => {
    expect(oldRequestDays({ pending_join_count: 1, oldest_join_request_at: ago(6) }, NOW)).toBe(0);
    expect(oldRequestDays({ pending_join_count: 1, oldest_join_request_at: ago(9) }, NOW)).toBe(9);
    expect(oldRequestDays({}, NOW)).toBe(0);
  });

  it("says why, and leaves out a course with nothing wrong", () => {
    const rows = coursesInTrouble([
      fine,
      { ...fine, id: 2, lecturer_id: null, media_count: 0 },
      { ...fine, id: 3, is_active: false, media_count: 0, pending_join_count: 1, oldest_join_request_at: ago(8) },
      { ...fine, id: 4, is_active: false, lecturer_id: null, media_count: 0 },
    ], NOW);
    expect(rows.map((r) => [r.course.id, r.reasons])).toEqual([[2, ["noLecturer", "noLessons"]], [3, ["oldRequests"]]]);
  });
});

describe("a student who stopped", () => {
  const lessons = [{ id: 1, is_published: true, created_at: ago(60) }];
  const student = (over) => ({ is_active: true, enrolled_at: ago(40), lastActivity: null, cells: {}, ...over });

  it("is one who has heard nothing for two weeks with something left", () => {
    expect(isStuck(student(), lessons, NOW)).toBe(true);
    expect(isStuck(student({ lastActivity: ago(20) }), lessons, NOW)).toBe(true);
    expect(isStuck(student({ lastActivity: ago(3) }), lessons, NOW)).toBe(false);
  });

  it("is not one who just joined, has finished, or was deactivated", () => {
    expect(isStuck(student({ enrolled_at: ago(2) }), lessons, NOW)).toBe(false);
    expect(isStuck(student({ cells: { 1: { status: "done" } } }), lessons, NOW)).toBe(false);
    expect(isStuck(student({ is_active: false }), lessons, NOW)).toBe(false);
  });

  it("is not one whose only unheard lesson is new, or a draft", () => {
    const done = { cells: { 1: { status: "done" } } };
    expect(isStuck(student(done), [...lessons, { id: 2, is_published: true, created_at: ago(1) }], NOW)).toBe(false);
    expect(isStuck(student(done), [...lessons, { id: 2, is_published: false, created_at: ago(50) }], NOW)).toBe(false);
  });
});
