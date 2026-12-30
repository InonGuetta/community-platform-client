import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { coursesApi } from "../../../../api/coursesApi";
import { notify } from "../../../../store/slicesAndThunks/snackbarSlice";
import { messageForError } from "../../../../utilities/apiError";
import { useTranslation } from "react-i18next";

const TYPING_PAUSE_MS = 250;

// Choosing lessons that are in the archive already, for a course. What was
// ticked stays ticked while the search changes, so a course is filled from
// several searches in one go.
export const useAddLessons = ({ courseId, onAdded, onClose }) => {
  const { t } = useTranslation("courses");
  const dispatch = useDispatch();
  const [search, setSearch] = useState("");
  const [list, setList] = useState({ status: "loading", items: [], hasMore: false });
  const [chosen, setChosen] = useState([]);
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stale = false;
    const timer = setTimeout(() => {
      coursesApi
        .getAddableLessons(courseId, search.trim())
        .then((found) => { if (!stale) setList({ status: "succeeded", ...found }); })
        .catch(() => { if (!stale) setList({ status: "failed", items: [], hasMore: false }); });
    }, search ? TYPING_PAUSE_MS : 0);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [courseId, search, attempt]);

  const add = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const { added, skipped } = await coursesApi.addLessons(courseId, chosen);
      dispatch(notify({
        message: [t("addLessons.done", { count: added }), skipped > 0 && t("addLessons.skipped", { count: skipped })].filter(Boolean).join(" "),
        severity: skipped > 0 ? "warning" : "success",
      }));
      onAdded();
      onClose();
    } catch (err) {
      dispatch(notify({ message: messageForError(err?.response?.data, t("addLessons.failed")), severity: "error" }));
      setSaving(false);
    }
  };

  return {
    ...list,
    searching: search.trim() !== "",
    setSearch,
    chosen,
    toggle: (id) => setChosen((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])),
    retry: () => {
      setList((l) => ({ ...l, status: "loading" }));
      setAttempt((n) => n + 1);
    },
    saving,
    add,
  };
};
