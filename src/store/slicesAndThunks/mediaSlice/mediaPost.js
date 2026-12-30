import { createApiThunk } from "../../createApiThunk";
import { mediaApi } from "../../../api/mediaApi";
import { setUploadProgress } from "../uiSlice";

// Progress is reported by dispatching, not by taking a callback in the thunk
// argument: the argument ends up in the action's meta, and a function there
// trips Redux's serializability check. The API layer takes the callback and
// stays unaware of Redux.
const upload = (formData, { dispatch }) =>
  mediaApi.upload(formData, (event) => {
    if (!event.total) return; // size unknown — leave the bar indeterminate
    dispatch(setUploadProgress(Math.round((event.loaded / event.total) * 100)));
  });

export const uploadMedia = createApiThunk("media/upload", "Upload failed", upload);

// One file of several (useUploadBatch). A type of its own so that it has no toast
// (notificationMiddleware): the dialog says how each went, and one at the end.
export const uploadOneOfMany = createApiThunk("media/uploadOneOfMany", "Upload failed", upload);
