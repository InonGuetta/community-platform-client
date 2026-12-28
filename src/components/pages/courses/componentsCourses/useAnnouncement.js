import { useState } from "react";
import { useDispatch } from "react-redux";
import { coursesApi } from "../../../../api/coursesApi";
import { notify } from "../../../../store/slicesAndThunks/snackbarSlice";
import { useTranslation } from "react-i18next";

// Sending a message to a whole course (PRD CRS-9). A failure keeps the dialog
// and what was typed in it.
export const useAnnouncement = (courseId, onClose) => {
  const { t } = useTranslation("courses");
  const dispatch = useDispatch();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (sending) return; // a second press would write to everybody twice
    setSending(true);
    try {
      const { sent } = await coursesApi.announce(courseId, message.trim());
      dispatch(notify({ message: t("announce.sent", { count: sent }), severity: "success" }));
      onClose();
    } catch {
      dispatch(notify({ message: t("announce.failed"), severity: "error" }));
      setSending(false);
    }
  };

  return { message, setMessage, sending, send };
};
