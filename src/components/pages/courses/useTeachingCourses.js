import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { fetchAllCourses, fetchMyStudents } from "../../../store/slicesAndThunks/coursesSlice/coursesGet";
import { createCourse } from "../../../store/slicesAndThunks/coursesSlice/coursesPost";

import { notify } from "../../../store/slicesAndThunks/snackbarSlice";
import { selectUser } from "../../../store/selectors/authSelectors";
import { selectCoursesStatus, selectMyStudents, selectOthersCourses, selectTaughtCourses } from "../../../store/selectors/coursesSelectors";
import { roles, statuses } from "../../../utilities/constant";
import { REQUESTS_PARAM } from "../../../utilities/courseTrack";
import { useAdminView } from "../../layout/useAdminView";
import { useLecturerOptions } from "./useLecturerOptions";
import { useTranslation } from "react-i18next";

// The teaching half of "הקורסים שלי": the courses the reader teaches, opening a
// new one, and the people waiting to join.
//
// A lecturer always has it — teaching is what their account is for. An admin
// has it while "תצוגת מנהל" is on, and sees the page as a student does without
// it. For anyone else nothing here is fetched or shown; what a caller may DO is
// the server's to decide either way.

// /my-courses?requests=ID (REQUESTS_PARAM) — an address rather than a state, so
// the count on a card is a real link, and the browser's "back" closes the dialog.

export const useTeachingCourses = () => {
  const { t } = useTranslation("courses");
  const dispatch = useDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useSelector(selectUser);
  const { showAdmin } = useAdminView();
  const courses = useSelector(selectTaughtCourses);
  const others = useSelector(selectOthersCourses);
  const students = useSelector(selectMyStudents);
  const status = useSelector(selectCoursesStatus);

  const isAdmin = user?.role === roles.admin;
  const teaches = user?.role === roles.lecturer || (isAdmin && showAdmin);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!teaches) return;
    dispatch(fetchAllCourses());
    dispatch(fetchMyStudents());
  }, [dispatch, teaches]);

  const lecturerOptions = useLecturerOptions(createOpen);

  const create = async (form) => {
    if (creating) return; // a second press while the first is on its way
    setCreating(true);
    const result = await dispatch(createCourse(form));
    setCreating(false);
    // The toast is the middleware's (toasts:failure.courses/create); the form
    // stays, with what was typed.
    if (result.meta.requestStatus !== "fulfilled") return;
    setCreateOpen(false);
    // A course for somebody else does not join the list on screen, so say
    // whose it is, over the plain "created".
    const course = result.payload;
    if (Number(course.lecturer_id) !== Number(user.id)) {
      const message = course.lecturer_id
        ? t("mine.createdFor", { lecturer: course.lecturer_name })
        : t("mine.createdUnassigned");
      dispatch(notify({ message, severity: "success" }));
    }
  };

  const requestsId = Number(searchParams.get(REQUESTS_PARAM));
  const closeRequests = () => {
    const next = new URLSearchParams(searchParams);
    next.delete(REQUESTS_PARAM);
    setSearchParams(next, { replace: true });
  };

  return {
    teaches,
    courses,
    // Everybody who learns with them, across their courses. An admin may well
    // teach nobody, and is not told so.
    students: teaches && (!isAdmin || students.length > 0) ? students : null,
    // ROST-7: what colleagues teach, to look at. An admin has them all in
    // "ניהול קורסים".
    others: teaches && !isAdmin ? others : [],
    loadingFirstTime: teaches && status === statuses.loading && courses.length === 0,
    failed: status === statuses.failed,
    retry: () => dispatch(fetchAllCourses()),
    requestsLink: (course) => ({ search: `?${REQUESTS_PARAM}=${course.id}` }),
    // Only a course on the list: an id typed by hand opens nothing.
    requestsCourse: (teaches && courses.find((c) => c.id === requestsId)) || null,
    closeRequests,
    openCreate: () => setCreateOpen(true),
    form: {
      open: createOpen,
      onClose: () => setCreateOpen(false),
      onSubmit: create,
      ...lecturerOptions,
      initial: { lecturer_id: user?.id },
    },
  };
};
