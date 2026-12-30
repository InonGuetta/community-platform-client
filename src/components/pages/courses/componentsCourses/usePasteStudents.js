import { useState } from "react";
import { useDispatch } from "react-redux";
import { coursesApi } from "../../../../api/coursesApi";
import { notify } from "../../../../store/slicesAndThunks/snackbarSlice";
import { MAX_PEOPLE, parsePeople } from "../../../../utilities/peopleList";
import { messageForError } from "../../../../utilities/apiError";
import { useTranslation } from "react-i18next";

// A pasted list of students: checked first, added only once whoever pasted it
// has seen who was found. `matches` is null until then.
export const usePasteStudents = ({ courseId, onEnroll, onClose }) => {
  const { t } = useTranslation("courses");
  const dispatch = useDispatch();
  const [text, setText] = useState("");
  const [matches, setMatches] = useState(null);
  const [busy, setBusy] = useState(false);

  const entries = parsePeople(text);
  const found = (matches ?? []).filter((m) => m.status === "found");
  // The same person by name and by address is one person.
  const people = [...new Map(found.map((m) => [m.user.id, m.user])).values()];

  const check = async () => {
    setBusy(true);
    try {
      setMatches(await coursesApi.matchStudents(courseId, entries));
    } catch (err) {
      dispatch(notify({ message: messageForError(err?.response?.data, t("paste.failed")), severity: "error" }));
    }
    setBusy(false);
  };

  const add = async () => {
    setBusy(true);
    const added = await onEnroll(courseId, people.map((p) => p.id));
    setBusy(false);
    if (added) onClose();
  };

  return {
    text, setText, entries, busy, check, add, people,
    tooMany: entries.length > MAX_PEOPLE,
    checked: matches !== null,
    entriesThat: (status) => (matches ?? []).filter((m) => m.status === status).map((m) => m.entry),
    back: () => setMatches(null),
  };
};
