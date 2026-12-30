import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchAllCourses } from "../../../store/slicesAndThunks/coursesSlice/coursesGet";
import { createCourse } from "../../../store/slicesAndThunks/coursesSlice/coursesPost";
import { updateCourse } from "../../../store/slicesAndThunks/coursesSlice/coursesPut";
import { deleteCourse } from "../../../store/slicesAndThunks/coursesSlice/coursesDelete";
import { selectAllCourses, selectCoursesStatus } from "../../../store/selectors/coursesSelectors";

import { selectUser } from "../../../store/selectors/authSelectors";
import { statuses } from "../../../utilities/constant";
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

  const [createOpen, setCreateOpen] = useState(false);
  const [editCourse, setEditCourse] = useState(null);
  // Ids, not rows: the dialogs show the course as the list holds it now, so
  // counts refreshed under an open dialog change what it says.
  const [deleteId, setDeleteId] = useState(null);
  const [rosterCourseId, setRosterCourseId] = useState(null);
  const [search, setSearch] = useState("");
  const [show, setShow] = useState("all");
  const lecturerOptions = useLecturerOptions(createOpen || editCourse !== null);
  const closing = useCourseClosing(() => setDeleteId(null));

  useEffect(() => {
    dispatch(fetchAllCourses());
  }, [dispatch]);

  // With one course the search and the switch are not on screen, so whatever
  // they were left at does not apply either.
  const term = search.trim().toLowerCase();
  const visibleCourses = courses.length > 1 ? courses.filter((c) => SHOWS[show](c) && matches(c, term)) : courses;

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
    if (result.meta.requestStatus !== "fulfilled") return; // the dialog stays, with the middleware's toast
    if (rosterCourseId === deleteId) setRosterCourseId(null);
    setDeleteId(null);
  };


  return {
    courses: visibleCourses, totalCourses: courses.length, status,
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
  };
};

export default useCoursesPageController;
