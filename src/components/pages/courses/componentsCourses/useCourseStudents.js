import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { fetchCourseStudents } from "../../../../store/slicesAndThunks/coursesSlice/coursesGet";
import { enrollStudent } from "../../../../store/slicesAndThunks/coursesSlice/coursesPost";
import { unenrollStudent } from "../../../../store/slicesAndThunks/coursesSlice/coursesDelete";
import { saveBlob } from "../../../../utilities/saveBlob";
import { rosterCsv, rosterFileName, CSV_BOM } from "../../../../utilities/rosterCsv";

// What the students of a course one manages can have done to them: added,
// removed (after a question), and exported. See CourseStudents.jsx.
//
// `onChange` runs after somebody was added or removed, for a page that shows
// more than this course's roster.
export const useCourseStudents = (course, onChange) => {
  const dispatch = useDispatch();
  // The student awaiting confirmation. ROST-8: removing somebody takes effect
  // at once — they stop seeing the course's lessons on their next request
  // (ROST-13) — so the X only asks.
  const [removing, setRemoving] = useState(null);

  useEffect(() => {
    dispatch(fetchCourseStudents(course.id));
  }, [dispatch, course.id]);

  const told = (result) => {
    if (result.meta.requestStatus === "fulfilled") onChange?.();
    return result;
  };

  return {
    enroll: async (courseId, studentId) => told(await dispatch(enrollStudent({ courseId, studentId }))),
    removing,
    askRemove: (_courseId, student) => setRemoving(student),
    cancelRemove: () => setRemoving(null),
    confirmRemove: async () => {
      const student = removing;
      setRemoving(null);
      told(await dispatch(unenrollStudent({ courseId: course.id, studentId: student.id })));
    },
    // ROST-11. From the roster on screen, which is what the user is looking at
    // and has already been fetched — see rosterCsv.js for why there is no
    // server endpoint for this.
    exportRoster: (students) =>
      saveBlob(
        new Blob([CSV_BOM, rosterCsv(students)], { type: "text/csv;charset=utf-8" }),
        rosterFileName(course.title)
      ),
  };
};
