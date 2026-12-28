import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchAllCourses, fetchCourseStudents, fetchMyStudents } from "../../../store/slicesAndThunks/coursesSlice/coursesGet";
import { createCourse, enrollStudent } from "../../../store/slicesAndThunks/coursesSlice/coursesPost";
import { updateCourse } from "../../../store/slicesAndThunks/coursesSlice/coursesPut";
import { deleteCourse, unenrollStudent } from "../../../store/slicesAndThunks/coursesSlice/coursesDelete";
import { fetchAllUsers } from "../../../store/slicesAndThunks/usersSlice/usersGet";
import { selectAllCourses, selectCoursesStatus, selectMyStudents } from "../../../store/selectors/coursesSelectors";
import { selectAllUsers } from "../../../store/selectors/usersSelectors";
import { selectUser } from "../../../store/selectors/authSelectors";
import { roles, statuses } from "../../../utilities/constant";
import { notify } from "../../../store/slicesAndThunks/snackbarSlice";
import { ERROR_CODES } from "../../../utilities/apiError";
import { saveBlob } from "../../../utilities/saveBlob";
import { rosterCsv, rosterFileName, CSV_BOM } from "../../../utilities/rosterCsv";
import { useTranslation } from "react-i18next";

const useCoursesPageController = () => {
  const { t } = useTranslation("courses");
  const dispatch = useDispatch();
  const courses = useSelector(selectAllCourses);
  const status = useSelector(selectCoursesStatus);
  const allUsers = useSelector(selectAllUsers);
  const currentUser = useSelector(selectUser);
  const myStudents = useSelector(selectMyStudents);
  const isAdmin = currentUser?.role === roles.admin;
  // Only a lecturer has a choice to make: an admin manages every course, so
  // "mine" and "all" would differ only in which ones they happen to teach.
  const isLecturer = currentUser?.role === roles.lecturer;

  const [createOpen, setCreateOpen] = useState(false);
  const [editCourse, setEditCourse] = useState(null);
  // Ids, not rows: the dialogs show the course as the list holds it now, so
  // counts refreshed under an open dialog change what it says.
  const [deleteId, setDeleteId] = useState(null);
  const [closeId, setCloseId] = useState(null);
  const [rosterCourseId, setRosterCourseId] = useState(null);
  // ROST-7. "mine" by default: the tab is where a lecturer runs their own
  // teaching, and opening it onto every course in the yeshiva buried those
  // few under everybody else's.
  const [scope, setScope] = useState("mine");
  // { course, student } awaiting confirmation — see handleUnenrollRequest.
  const [unenrollTarget, setUnenrollTarget] = useState(null);

  useEffect(() => {
    dispatch(fetchAllCourses());
    // The lecturer dropdown is built from the user list, and only an admin may
    // read it (/users is admin-only). The ENROLMENT picker no longer comes from
    // here: it searches through /courses/:id/enrollable-students instead, which
    // is what let enrolment open to lecturers without also opening the whole
    // membership list to them.
    if (isAdmin) dispatch(fetchAllUsers());
  }, [dispatch, isAdmin]);

  // Who this lecturer teaches, across all their courses. Fetched for anybody who
  // can manage a course; an admin who teaches nothing simply gets an empty list,
  // which is the honest answer to "who learns with me".
  useEffect(() => {
    dispatch(fetchMyStudents());
  }, [dispatch]);

  // A lecturer manages only their own courses; an admin sees every course as
  // manageable. Mirrors canManageMedia, but reads lecturer_id off a course row.
  const canManage = (course) =>
    isAdmin || Number(course?.lecturer_id) === Number(currentUser?.id);

  // Fetch a roster the first time its course is opened — and only a course this
  // user manages. The server answers 403 for anyone else's (a roster is names
  // and emails), so asking for one opened from "all courses" was a guaranteed
  // error toast on every click.
  const rosterManageable = canManage(courses.find((c) => c.id === rosterCourseId));
  useEffect(() => {
    if (rosterCourseId !== null && rosterManageable) dispatch(fetchCourseStudents(rosterCourseId));
  }, [rosterCourseId, rosterManageable, dispatch]);

  const visibleCourses = isLecturer && scope === "mine" ? courses.filter(canManage) : courses;

  const lecturers = allUsers.filter(
    (u) => u.is_active && (u.role === roles.lecturer || u.role === roles.admin)
  );

  const handleCreate = async (form) => {
    const result = await dispatch(createCourse(form));
    if (result.meta.requestStatus === "fulfilled") setCreateOpen(false);
  };

  const handleUpdate = async (form) => {
    const result = await dispatch(updateCourse({ id: editCourse.id, ...form }));
    if (result.meta.requestStatus === "fulfilled") setEditCourse(null);
  };

  const handleDeleteConfirm = async () => {
    const result = await dispatch(deleteCourse(deleteId));
    if (result.meta.requestStatus !== "fulfilled") {
      // Somebody joined, or a lesson was added, since the list was read: read it
      // again, and the open dialog says what is in the course.
      if (result.payload?.code === ERROR_CODES.COURSE_NOT_EMPTY) dispatch(fetchAllCourses());
      return;
    }
    if (rosterCourseId === deleteId) setRosterCourseId(null);
    setDeleteId(null);
    dispatch(fetchMyStudents());
  };

  // Closing (PRD ROST-15) is is_active: enrolled students keep the lessons and
  // their progress, the join code stops, and it can be opened again.
  const setActive = async (id, isActive) => {
    const result = await dispatch(updateCourse({ id, isActive }));
    if (result.meta.requestStatus !== "fulfilled") return;
    setCloseId(null);
    setDeleteId(null);
    dispatch(notify({ message: t(isActive ? "close.reopened" : "close.closed"), severity: "success" }));
  };

  // "My students" is a list across every course, built by the server, and the
  // roster reducers only patch the one course. Without asking again, somebody
  // just added was missing from it — and somebody just removed stayed in it —
  // until the tab was reloaded.
  const refreshMyStudents = (result) => {
    if (result.meta.requestStatus === "fulfilled") dispatch(fetchMyStudents());
    return result;
  };

  const handleEnroll = async (courseId, studentId) =>
    refreshMyStudents(await dispatch(enrollStudent({ courseId, studentId })));

  // ROST-8. Removing somebody used to happen on the X itself, with no second
  // step — and it takes effect at once: the student stops seeing the course's
  // lessons on their next request (ROST-13). One stray click on a chip cost a
  // student their access, silently. So the X only asks.
  const handleUnenrollRequest = (courseId, student) =>
    setUnenrollTarget({ course: courses.find((c) => c.id === courseId), student });
  const handleUnenrollCancel = () => setUnenrollTarget(null);
  const handleUnenrollConfirm = async () => {
    const { course, student } = unenrollTarget;
    setUnenrollTarget(null);
    refreshMyStudents(await dispatch(unenrollStudent({ courseId: course.id, studentId: student.id })));
  };

  // ROST-11. From the roster on screen, which is what the user is looking at
  // and has already been fetched — see rosterCsv.js for why there is no server
  // endpoint for this.
  const handleExportRoster = (course, students) =>
    saveBlob(
      new Blob([CSV_BOM, rosterCsv(students)], { type: "text/csv;charset=utf-8" }),
      rosterFileName(course.title)
    );

  return {
    courses: visibleCourses, totalCourses: courses.length, status, lecturers, isAdmin, canManage, myStudents,
    isLecturer, scope, setScope,
    createOpen, setCreateOpen,
    editCourse, setEditCourse,
    failed: status === statuses.failed && courses.length === 0,
    retry: () => dispatch(fetchAllCourses()),
    deleteTarget: courses.find((c) => c.id === deleteId) ?? null,
    askDelete: (course) => setDeleteId(course.id),
    cancelDelete: () => setDeleteId(null),
    closeTarget: courses.find((c) => c.id === closeId) ?? null,
    askClose: (course) => setCloseId(course.id),
    cancelClose: () => setCloseId(null),
    closeCourse: (course) => setActive(course.id, false),
    reopenCourse: (course) => setActive(course.id, true),
    rosterCourseId, setRosterCourseId,
    handleCreate, handleUpdate, handleDeleteConfirm, handleEnroll,
    unenrollTarget, handleUnenrollRequest, handleUnenrollCancel, handleUnenrollConfirm,
    handleExportRoster,
  };
};

export default useCoursesPageController;
