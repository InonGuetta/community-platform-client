import { lecturerIdFor } from "./lessonFields";

// What a chosen file is, and the request that uploads it — the same for one
// file and for each of several.

// The type a file is filed as, read off its MIME type. A browser that reports no
// type for an audio or video file (some do for less common containers) falls
// back to the extension; anything else — a PDF, a Word file, plain text — is a
// text item. The person can change the answer in the form (UI_UX_FIXES 4.12).
const AUDIO_EXTENSION = /\.(mp3|m4a|wav|ogg|oga|aac|flac|opus)$/i;
const VIDEO_EXTENSION = /\.(mp4|m4v|mov|webm|mkv|avi)$/i;
export const detectMediaType = (file) => {
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "audio";
  if (!file.type && AUDIO_EXTENSION.test(file.name)) return "audio";
  if (!file.type && VIDEO_EXTENSION.test(file.name)) return "video";
  return "text";
};

// The same kinds the file input offers (its `accept`): a drop is not filtered by
// the browser, so it is checked here.
export const isAcceptable = (file) =>
  /^(video|audio)\//.test(file.type) || /\.(pdf|txt|doc|docx)$/i.test(file.name);

// "shiur_01-berachot.mp3" → "shiur 01-berachot": a first title, for editing.
export const titleFromFile = (file) =>
  file.name.replace(/\.[^.]+$/, "").replace(/_+/g, " ").replace(/\s+/g, " ").trim() || file.name;

export const uploadForm = ({ file, fields, user, courses }) => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("title", fields.title);
  formData.append("description", fields.description);
  formData.append("mediaType", fields.mediaType);
  // Omitted entirely when no course is chosen: FormData stringifies, so an
  // empty selection would arrive as the string "" and fail optionalId.
  if (fields.courseId) formData.append("courseId", fields.courseId);
  // The account the lesson credits — see lecturerIdFor. Omitted, like the
  // course, when there is nobody to name.
  const lecturerId = lecturerIdFor(user, courses.find((c) => String(c.id) === String(fields.courseId)));
  if (lecturerId !== undefined) formData.append("lecturerId", lecturerId);
  // Sent only when the uploader typed something. Omitting the key is what lets
  // the server apply its own default, so blank here and absent here cannot
  // produce different rows.
  if (fields.creatorName.trim()) formData.append("creatorName", fields.creatorName.trim());
  // A picked tag is an OBJECT from the taxonomy and travels as its id; a typed
  // one is a plain STRING and travels as a name. The id is what disambiguates
  // the five names that occur in two branches — a name could not say which was
  // meant. Appended one at a time because multipart has no array type.
  fields.tags.forEach((tag) => {
    if (typeof tag === "string") formData.append("tags", tag);
    else formData.append("tagIds", tag.id);
  });
  return formData;
};
