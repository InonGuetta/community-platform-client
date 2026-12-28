import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchAllCourses, fetchMyStudents } from "../../../store/slicesAndThunks/coursesSlice/coursesGet";
import { createCourse } from "../../../store/slicesAndThunks/coursesSlice/coursesPost";
import { updateCourse } from "../../../store/slicesAndThunks/coursesSlice/coursesPut";
import { deleteCourse } from "../../../store/slicesAndThunks/coursesSlice/coursesDelete";
import { selectAllCourses, selectCoursesStatus, selectMyStudents } from "../../../store/selectors/coursesSelectors";

import { selectUser } from "../../../store/selectors/authSelectors";
import { roles, statuses } from "../../../utilities/constant";
import { ERROR_CODES } from "../../../utilities/apiError";
import { useCourseClosing } from "./useCourseClosing";
import { useLecturerOptions } from "./useLecturerOptions";

// What the list is narrowed to, beside the search.
const SHOWS = {
  all: () => true,
  open: (course) => course.is_active,
  closed: (course) => !course.is_active,
  waiting: (course) => course.pending_join_count > 0,
};
const matches = (course, term) =>
  [course.title, course.lecturer_name].some((text) => (text ?? "").toLowerCase().includes(term));

const useCoursesPageController = () => {
  const dispatch = useDispatch();
  const courses = useSelector(selectAllCourses);
  const status = useSelector(selectCoursesStatus);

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
  const [rosterCourseId, setRosterCourseId] = useState(null);
  // ROST-7. "mine" by default: the tab is where a lecturer runs their own
  // teaching, and opening it onto every course in the yeshiva buried those
  // few under everybody else's.
  const [scope, setScope] = useState("mine");
  const [search, setSearch] = useState("");
  const [show, setShow] = useState("all");
  const lecturerOptions = useLecturerOptions(createOpen || editCourse !== null);
  const closing = useCourseClosing(() => setDeleteId(null));

  useEffect(() => {
    dispatch(fetchAllCourses());
  }, [dispatch]);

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

  const inScope = isLecturer && scope === "mine" ? courses.filter(canManage) : courses;
  // With one course the search and the switch are not on screen, so whatever
  // they were left at does not apply either.
  const term = search.trim().toLowerCase();
  const visibleCourses = inScope.length > 1 ? inScope.filter((c) => SHOWS[show](c) && matches(c, term)) : inScope;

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


  return {
    courses: visibleCourses, totalCourses: courses.length, scopeCount: inScope.length, status, isAdmin, canManage, myStudents,
    isLecturer, scope, setScope,
    setSearch, show, setShow,
    // An admin opens a course in their own name unless they choose otherwise,
    // as on "הקורסים שלי".
    createOpen, setCreateOpen, createInitial: { lecturer_id: currentUser?.id }, lecturerOptions,
    editCourse, setEditCourse,
    failed: status === statuses.failed && courses.length === 0,
    retry: () => dispatch(fetchAllCourses()),
    deleteTarget: courses.find((c) => c.id === deleteId) ?? null,
    askDelete: (course) => setDeleteId(course.id),
    cancelDelete: () => setDeleteId(null),
    closeTarget: courses.find((c) => c.id === closing.target) ?? null,
    closing,
    rosterCourseId, setRosterCourseId,
    handleCreate, handleUpdate, handleDeleteConfirm,
    refreshMyStudents: () => dispatch(fetchMyStudents()),
  };
};

export default useCoursesPageController;
