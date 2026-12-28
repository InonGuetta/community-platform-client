import { useState } from "react";
import { useDispatch } from "react-redux";
import { updateCourse } from "../../../store/slicesAndThunks/coursesSlice/coursesPut";
import { notify } from "../../../store/slicesAndThunks/snackbarSlice";
import { useTranslation } from "react-i18next";

// Closing a course (PRD ROST-15) is is_active: enrolled students keep the
// lessons and their progress, the join code stops, and it can be opened again.
// Closing asks first; reopening does not. `target` is the id being asked about.
export const useCourseClosing = (onDone) => {
  const { t } = useTranslation("courses");
  const dispatch = useDispatch();
  const [target, setTarget] = useState(null);

  const setActive = async (id, isActive) => {
    const result = await dispatch(updateCourse({ id, isActive }));
    if (result.meta.requestStatus !== "fulfilled") return;
    setTarget(null);
    onDone?.(result.payload);
    dispatch(notify({ message: t(isActive ? "close.reopened" : "close.closed"), severity: "success" }));
  };

  return {
    target,
    ask: (course) => setTarget(course.id),
    cancel: () => setTarget(null),
    close: (course) => setActive(course.id, false),
    reopen: (course) => setActive(course.id, true),
  };
};
