// What in a course is waiting for somebody — asked by the course list, which
// marks one course's old requests, and by the admin's dashboard, which gathers
// the courses that have any (PRD ADM-9).

// A week: long enough that a lecturer who opens the site on their teaching day
// has had the chance to answer.
export const OLD_REQUEST_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

// How many days the longest-waiting join request has waited, once that is too
// long; 0 otherwise. The date is sent only to whoever manages the course.
export const oldRequestDays = (course, now = Date.now()) => {
  if (!(course?.pending_join_count > 0) || !course.oldest_join_request_at) return 0;
  const days = Math.floor((now - new Date(course.oldest_join_request_at).getTime()) / DAY_MS);
  return days >= OLD_REQUEST_DAYS ? days : 0;
};

/**
 * The courses somebody should look at, each with why: "noLecturer" (nobody
 * runs it), "noLessons" (nothing to hear), "oldRequests" (people left waiting).
 * A closed course needs no lecturer and no lessons, but whoever asked to join
 * it is still waiting for an answer.
 */
export const coursesInTrouble = (courses, now = Date.now()) =>
  courses
    .map((course) => ({
      course,
      days: oldRequestDays(course, now),
      reasons: [
        course.is_active && !course.lecturer_id && "noLecturer",
        course.is_active && !(Number(course.media_count) > 0) && "noLessons",
        oldRequestDays(course, now) > 0 && "oldRequests",
      ].filter(Boolean),
    }))
    .filter((row) => row.reasons.length > 0);
