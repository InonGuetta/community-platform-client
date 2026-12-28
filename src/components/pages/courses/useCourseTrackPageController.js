import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { coursesApi } from "../../../api/coursesApi";
import { notify } from "../../../store/slicesAndThunks/snackbarSlice";
import { selectUser } from "../../../store/selectors/authSelectors";
import { roles } from "../../../utilities/constant";
import { useAdminView } from "../../layout/useAdminView";
import { useCourseManagement } from "./useCourseManagement";
import { useTranslation } from "react-i18next";

// Why the course could not be shown. A malformed id in the address (400) is a
// course that does not exist, like any other.
const FAILURES = { 400: "notFound", 403: "forbidden", 404: "notFound" };

// One course as a track (PRD CRS-1, CRS-2): its lessons in order with the
// reader's progress, the lesson to carry on from, and — for its lecturer —
// arranging the order by dragging. Running the course beyond that is `manage`,
// useCourseManagement.
//
// Local state rather than the store: nothing else on screen reads a track, and
// it is read fresh each time the page opens, since progress moves whenever a
// lesson is listened to anywhere.
export const useCourseTrackPageController = () => {
  const { t } = useTranslation("courses");
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector(selectUser);
  const { showAdmin } = useAdminView();
  const [state, setState] = useState({ status: "loading", data: null, failure: null });

  useEffect(() => {
    let current = true;
    setState({ status: "loading", data: null, failure: null });
    coursesApi
      .getLessons(id)
      .then((data) => { if (current) setState({ status: "succeeded", data, failure: null }); })
      .catch((err) => {
        if (current) setState({ status: "failed", data: null, failure: FAILURES[err?.response?.status] ?? "loadFailed" });
      });
    return () => { current = false; };
  }, [id]);

  // After a change made here: the page stays on screen while it is read again,
  // and stays as it was if that fails.
  const reload = useCallback(async () => {
    try {
      const fresh = await coursesApi.getLessons(id);
      setState((s) => (s.data?.course.id === fresh.course.id ? { ...s, data: fresh } : s));
    } catch {
      dispatch(notify({ message: t("track.loadFailed"), severity: "error" }));
    }
  }, [id, dispatch, t]);

  // Optimistic: the rows move as they are dropped, and move back if the server
  // refuses — a list that snaps back without a word reads as a drop that missed.
  const reorder = useCallback(async (orderedIds) => {
    const previous = state.data;
    if (!previous) return;
    const byId = new Map(previous.lessons.map((l) => [l.id, l]));
    setState((s) => ({ ...s, data: { ...s.data, lessons: orderedIds.map((lessonId) => byId.get(lessonId)) } }));
    try {
      await coursesApi.reorderLessons(previous.course.id, orderedIds);
    } catch {
      setState((s) => ({ ...s, data: previous }));
      dispatch(notify({ message: t("track.reorderFailed"), severity: "error" }));
    }
  }, [state.data, dispatch, t]);

  const data = state.data;
  // `canArrange` is the server's: this course is the reader's to manage. An
  // admin with "תצוגת מנהל" off sees the course as its students do.
  const allowed = Boolean(data?.canArrange);
  const manages = allowed && (user?.role !== roles.admin || showAdmin);
  const manage = useCourseManagement({
    courseId: data?.course.id ?? null,
    allowed,
    manages,
    lessons: data?.lessons ?? [],
    reload,
    onCourse: (course) => setState((s) => ({ ...s, data: { ...s.data, course: { ...s.data.course, ...course } } })),
  });
  const next = data?.summary?.nextId ? data.lessons.find((l) => l.id === data.summary.nextId) : null;

  return {
    status: state.status,
    failure: state.failure,
    course: data?.course ?? null,
    lessons: data?.lessons ?? [],
    summary: data?.summary ?? { total: 0, completed: 0, nextId: null },
    manages,
    manage,
    reload,
    next,
    reorder,
    openLesson: (lessonId) => navigate(`/media/${lessonId}`),
    goToMyCourses: () => navigate("/my-courses"),
  };
};
