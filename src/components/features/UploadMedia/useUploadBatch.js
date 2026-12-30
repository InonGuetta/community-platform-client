import { useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { uploadOneOfMany } from "../../../store/slicesAndThunks/mediaSlice/mediaPost";
import { setUploadProgress } from "../../../store/slicesAndThunks/uiSlice";
import { notify } from "../../../store/slicesAndThunks/snackbarSlice";
import { messageForError } from "../../../utilities/apiError";
import { detectMediaType, titleFromFile, uploadForm } from "./uploadFiles";
import { useTranslation } from "react-i18next";

// Several files in one go: a row for each, with a title of its own, and the
// lecturer, tags and course chosen once for all of them (useUploadMedia's
// `fields`). One file after another — two recordings at once would only make
// both slower. A file that fails says why on its row and stays for another try;
// the ones after it go on.
//
//   row.status   waiting | uploading | done | failed
export const useUploadBatch = ({ onUploaded }) => {
  const { t } = useTranslation("upload");
  const dispatch = useDispatch();
  const [rows, setRows] = useState([]);
  const nextKey = useRef(1);
  const stopAsked = useRef(false);
  const [stopping, setStopping] = useState(false);

  const change = (key, over) => setRows((all) => all.map((row) => (row.key === key ? { ...row, ...over } : row)));

  // Answers whether every row is stored, so that the dialog may close.
  const upload = async ({ fields, user, courses }) => {
    stopAsked.current = false;
    let stored = 0;
    let left = 0;
    for (const row of rows.filter((r) => r.status !== "done")) {
      if (stopAsked.current) {
        left += 1;
        continue;
      }
      dispatch(setUploadProgress(0));
      change(row.key, { status: "uploading", error: null });
      const form = uploadForm({
        file: row.file, user, courses,
        fields: { ...fields, title: row.title.trim(), description: "", mediaType: row.mediaType },
      });
      const result = await dispatch(uploadOneOfMany(form));
      if (result.meta.requestStatus === "fulfilled") {
        stored += 1;
        change(row.key, { status: "done" });
        onUploaded?.(result.payload);
      } else {
        left += 1;
        change(row.key, { status: "failed", error: messageForError(result.payload, t("batch.failed")) });
      }
    }
    setStopping(false);
    if (stored > 0) dispatch(notify({ message: t("batch.uploaded", { count: stored }), severity: left > 0 ? "warning" : "success" }));
    return left === 0;
  };

  return {
    rows,
    add: (files) => {
      const added = files.map((file) => ({
        key: nextKey.current++, file, title: titleFromFile(file), mediaType: detectMediaType(file), status: "waiting", error: null,
      }));
      setRows((all) => [...all, ...added]);
    },
    rename: (key, title) => change(key, { title }),
    remove: (key) => setRows((all) => all.filter((row) => row.key !== key)),
    clear: () => setRows([]),
    upload,
    // After the file on its way: cutting it off would leave nobody sure whether
    // it was stored.
    stop: () => {
      stopAsked.current = true;
      setStopping(true);
    },
    stopping,
    ready: rows.some((r) => r.status !== "done") && rows.every((r) => r.title.trim()),
    retrying: rows.some((r) => r.status === "failed"),
  };
};
