import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { coursesApi } from "../../../api/coursesApi";
import { deleteCourse } from "../../../store/slicesAndThunks/coursesSlice/coursesDelete";
import { fetchAllCourses } from "../../../store/slicesAndThunks/coursesSlice/coursesGet";
import { createJoinCode } from "../../../store/slicesAndThunks/coursesSlice/coursesPost";
import { updateCourse } from "../../../store/slicesAndThunks/coursesSlice/coursesPut";
import { notify } from "../../../store/slicesAndThunks/snackbarSlice";
import { openUpload } from "../../../store/slicesAndThunks/uiSlice";
import { selectAllCourses, selectCoursesStatus } from "../../../store/selectors/coursesSelectors";
import { selectUiState } from "../../../store/selectors/uiSelectors";
import { selectUser } from "../../../store/selectors/authSelectors";
import { roles, statuses } from "../../../utilities/constant";
import { ERROR_CODES, messageForError } from "../../../utilities/apiError";
import { REQUESTS_PARAM } from "../../../utilities/courseTrack";
import { useCourseClosing } from "./useCourseClosing";
import { useLecturerOptions } from "./useLecturerOptions";
import { useTranslation } from "react-i18next";

// Running a course from its own page (PRD CRS-7): editing it, closing it, its
// students, its join code and requests, its lessons, and writing to everybody
// in it. For whoever manages it; for anyone else nothing here is asked for.
//
//   courseId   the course on the page, null until it has loaded
//   allowed    the server's answer: the reader may manage this course
//   manages    …and sees the controls: an admin with "תצוגת מנהל" off does not
//   lessons    its lessons, as the page shows them
//   reload     reads the page's lessons again
//   onCourse   the course as an edit left it
export const useCourseManagement = ({ courseId, allowed, manages, lessons, reload, onCourse }) => {
  const { t } = useTranslation("courses");
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useSelector(selectUser);
  const rows = useSelector(selectAllCourses);
  const status = useSelector(selectCoursesStatus);
  const { isUploadOpen } = useSelector(selectUiState);

  const [editing, setEditing] = useState(false);
  const [announcing, setAnnouncing] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [choosingLessons, setChoosingLessons] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const closing = useCourseClosing(onCourse);
  const lecturerOptions = useLecturerOptions(editing);

  // /my-courses/ID?requests=1 — where a join request's notification leads. It
  // was asked for by name, so it opens for an admin whatever their switch says.
  const requestsAsked = allowed && searchParams.has(REQUESTS_PARAM);

  // The course's full row (its code, how many wait, how many study) is the
  // catalogue's: the join-code panel and the roster keep it up to date there.
  const needsRow = Boolean(courseId) && (manages || requestsAsked);
  useEffect(() => {
    if (needsRow) dispatch(fetchAllCourses());
  }, [dispatch, needsRow, courseId]);
  const course = needsRow ? rows.find((c) => Number(c.id) === Number(courseId)) ?? null : null;

  const save = async (form) => {
    const result = await dispatch(updateCourse({ id: courseId, ...form }));
    if (result.meta.requestStatus !== "fulfilled") return;
    setEditing(false);
    onCourse(result.payload);
  };

  const removeLesson = async () => {
    const lesson = removing;
    setRemoving(null);
    try {
      await coursesApi.removeLesson(courseId, lesson.id);
      dispatch(notify({ message: t("removeLesson.done"), severity: "success" }));
      dispatch(fetchAllCourses()); // the lesson count
    } catch (err) {
      dispatch(notify({ message: messageForError(err?.response?.data, t("removeLesson.failed")), severity: "error" }));
    }
    reload();
  };

  const lessonsAdded = () => {
    reload();
    dispatch(fetchAllCourses()); // the lesson count
  };

  const confirmDelete = async () => {
    const result = await dispatch(deleteCourse(courseId));
    if (result.meta.requestStatus === "fulfilled") navigate("/my-courses", { replace: true });
    // Somebody joined, or a lesson was added, meanwhile: read it again, and the
    // open dialog says what is in the course.
    else if (result.payload?.code === ERROR_CODES.COURSE_NOT_EMPTY) dispatch(fetchAllCourses());
  };

  const hasStudents = Number(course?.student_count) > 0;
  const hasCode = Boolean(course?.join_code);
  const canAddLesson = course?.is_active !== false;
  const addLesson = () => dispatch(openUpload());
  // Shown until there is something to teach and somebody to teach it to.
  const showSteps = Boolean(course) && (lessons.length === 0 || !hasStudents);

  return {
    course,
    loading: needsRow && !course && status !== statuses.failed && status !== statuses.succeeded,
    failed: needsRow && !course && status === statuses.failed,
    retry: () => dispatch(fetchAllCourses()),

    steps: showSteps
      ? [
        { key: "lesson", done: lessons.length > 0, onStart: canAddLesson ? addLesson : null, onFromArchive: canAddLesson ? () => setChoosingLessons(true) : null },
        { key: "student", done: hasStudents, onStart: () => document.getElementById(STUDENTS_ID)?.scrollIntoView({ behavior: "smooth" }) },
        { key: "code", done: hasCode, onStart: canAddLesson ? () => dispatch(createJoinCode(courseId)) : null },
      ]
      : null,

    // While the first steps offer to create the code, its panel would only offer
    // it again. Not so with requests still waiting from a code since removed.
    showJoinCode: !(showSteps && canAddLesson && !hasCode && !(Number(course?.pending_join_count) > 0)),

    hasStudents,
    canAddLesson,
    addLesson,
    uploadOpen: isUploadOpen,
    choosingLessons,
    chooseLessons: () => setChoosingLessons(true),
    closeChooseLessons: () => setChoosingLessons(false),
    lessonsAdded,

    // A course opened by mistake: with nobody and nothing in it, it may simply
    // go. One in use is closed; deleting that is an admin's, in "ניהול קורסים".
    canDelete: Boolean(course) && !hasStudents && lessons.length === 0,
    deleting,
    askDelete: () => setDeleting(true),
    cancelDelete: () => setDeleting(false),
    confirmDelete,
    isAdmin: user?.role === roles.admin,

    edit: { open: editing, onOpen: () => setEditing(true), onClose: () => setEditing(false), onSubmit: save, ...lecturerOptions },
    closing,
    announcing,
    openAnnounce: () => setAnnouncing(true),
    closeAnnounce: () => setAnnouncing(false),

    removing,
    askRemoveLesson: setRemoving,
    cancelRemoveLesson: () => setRemoving(null),
    removeLesson,

    requestsOpen: requestsAsked && Boolean(course),
    closeRequests: () => {
      const next = new URLSearchParams(searchParams);
      next.delete(REQUESTS_PARAM);
      setSearchParams(next, { replace: true });
    },
  };
};

// The students section, which the first step scrolls to.
export const STUDENTS_ID = "course-students";
