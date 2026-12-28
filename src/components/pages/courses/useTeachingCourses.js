import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { fetchAllCourses } from "../../../store/slicesAndThunks/coursesSlice/coursesGet";
import { createCourse } from "../../../store/slicesAndThunks/coursesSlice/coursesPost";
import { fetchAllUsers } from "../../../store/slicesAndThunks/usersSlice/usersGet";
import { notify } from "../../../store/slicesAndThunks/snackbarSlice";
import { selectUser } from "../../../store/selectors/authSelectors";
import { selectCoursesStatus, selectTaughtCourses } from "../../../store/selectors/coursesSelectors";
import { selectActiveUsers } from "../../../store/selectors/usersSelectors";
import { messageForError } from "../../../utilities/apiError";
import { roles, statuses } from "../../../utilities/constant";
import { isPrivileged } from "../../../utilities/permissions";
import { useAdminView } from "../../layout/useAdminView";
import { useTranslation } from "react-i18next";

// The teaching half of "הקורסים שלי": the courses the reader teaches, opening a
// new one, and the people waiting to join.
//
// A lecturer always has it — teaching is what their account is for. An admin
// has it while "תצוגת מנהל" is on, and sees the page as a student does without
// it. For anyone else nothing here is fetched or shown; what a caller may DO is
// the server's to decide either way.

// /my-courses?requests=ID — an address rather than a state, so the count on a
// card is a real link, and the browser's "back" closes the dialog.
export const REQUESTS_PARAM = "requests";

export const useTeachingCourses = () => {
  const { t } = useTranslation("courses");
  const dispatch = useDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useSelector(selectUser);
  const { showAdmin } = useAdminView();
  const courses = useSelector(selectTaughtCourses);
  const status = useSelector(selectCoursesStatus);
  const activeUsers = useSelector(selectActiveUsers);

  const isAdmin = user?.role === roles.admin;
  const teaches = user?.role === roles.lecturer || (isAdmin && showAdmin);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (teaches) dispatch(fetchAllCourses());
  }, [dispatch, teaches]);

  // Only an admin chooses the lecturer (and only an admin may read /users), so
  // the list is read when the form opens and not with every visit to the page.
  useEffect(() => {
    if (createOpen && isAdmin) dispatch(fetchAllUsers());
  }, [dispatch, createOpen, isAdmin]);

  // The reader is always a choice: they are the default, and the field would
  // otherwise hold a value with no option until the list arrives.
  const lecturers = isAdmin
    ? [user, ...activeUsers.filter((u) => isPrivileged(u) && Number(u.id) !== Number(user.id))]
    : [];

  const create = async (form) => {
    if (creating) return; // a second press while the first is on its way
    setCreating(true);
    const result = await dispatch(createCourse(form));
    setCreating(false);
    if (result.meta.requestStatus !== "fulfilled") {
      dispatch(notify({ message: messageForError(result.payload, t("mine.createFailed")), severity: "error" }));
      return;
    }
    setCreateOpen(false);
    // A course for somebody else does not join the list on screen, so say it
    // was made; one's own is its own answer.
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
    loadingFirstTime: teaches && status === statuses.loading && courses.length === 0,
    failed: status === statuses.failed,
    requestsLink: (course) => ({ search: `?${REQUESTS_PARAM}=${course.id}` }),
    // Only a course on the list: an id typed by hand opens nothing.
    requestsCourse: (teaches && courses.find((c) => c.id === requestsId)) || null,
    closeRequests,
    openCreate: () => setCreateOpen(true),
    form: {
      open: createOpen,
      onClose: () => setCreateOpen(false),
      onSubmit: create,
      lecturers,
      canAssignLecturer: isAdmin,
      initial: { lecturer_id: user?.id },
    },
  };
};
