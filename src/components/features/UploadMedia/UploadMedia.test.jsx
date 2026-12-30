// @vitest-environment jsdom
import { test, expect, describe, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import uiReducer, { openUpload } from "../../../store/slicesAndThunks/uiSlice";
import mediaReducer from "../../../store/slicesAndThunks/mediaSlice/mediaSlice";
import coursesReducer from "../../../store/slicesAndThunks/coursesSlice/coursesSlice";
import notificationReducer from "../../../store/slicesAndThunks/snackbarSlice";

// Uploading a lesson: what the dialog asks the server for when it opens, the
// form it sends, what happens on success and on failure, and the tag question
// that follows an untagged upload. Only the APIs are replaced.

const mediaApi = vi.hoisted(() => ({
  upload: vi.fn(), update: vi.fn(), creators: vi.fn(), tags: vi.fn(), tagSuggestions: vi.fn(),
}));
const getAllCourses = vi.hoisted(() => vi.fn());

vi.mock("../../../api/mediaApi", () => ({ mediaApi }));
vi.mock("../../../api/coursesApi", () => ({ coursesApi: { getAll: (...a) => getAllCourses(...a) } }));
// The tag question is its own dialog with its own tests; here, only whether it
// is asked and what its two answers do.
vi.mock("../TagPicker/SuggestTagsDialog", () => ({
  default: ({ open, item, suggestions, onSkip, onSave }) => (open ? (
    <div data-testid="suggest" data-item={item?.id} data-count={suggestions.length}>
      <button onClick={onSkip}>skip-tags</button>
      <button onClick={() => onSave(item.id, { tagIds: [3], tags: ["חדש"] })}>save-tags</button>
    </div>
  ) : null),
}));

import UploadMedia from "./UploadMedia";

const renderUpload = () => {
  const store = configureStore({
    reducer: {
      ui: uiReducer, media: mediaReducer, courses: coursesReducer, notification: notificationReducer,
      auth: () => ({ user: { id: 5, role: "lecturer", display_name: "הרב" } }),
    },
  });
  store.dispatch(openUpload());
  render(<Provider store={store}><UploadMedia open /></Provider>);
  return store;
};

const chooseFile = (type = "audio/mpeg", name = "shiur.mp3") => {
  const file = new File(["x"], name, { type });
  fireEvent.change(document.getElementById("media-file-input"), { target: { files: [file] } });
  return file;
};
const typeTitle = (title) => fireEvent.change(screen.getByLabelText(/כותרת/), { target: { value: title } });
const sent = () => Object.fromEntries([...mediaApi.upload.mock.calls[0][0].entries()].map(([k, v]) => [k, typeof v === "string" ? v : v.name]));
const notices = (store) => JSON.stringify(store.getState().notification);

beforeEach(() => {
  vi.clearAllMocks();
  getAllCourses.mockResolvedValue([]);
  mediaApi.creators.mockResolvedValue([{ name: "הרב כהן" }]);
  mediaApi.tags.mockResolvedValue([]);
  mediaApi.upload.mockResolvedValue({ id: 41, title: "שיעור", tags: [] });
  mediaApi.tagSuggestions.mockResolvedValue([{ id: 3, name: "תפילה" }]);
  mediaApi.update.mockImplementation(async (id, payload) => ({ id, ...payload }));
});

test("opening asks for the courses, the creators and the tag tree", async () => {
  renderUpload();
  await waitFor(() => expect(getAllCourses).toHaveBeenCalled());
  expect(mediaApi.creators).toHaveBeenCalled();
  expect(mediaApi.tags).toHaveBeenCalled();
});

describe("sending it", () => {
  test("sends the file with what was typed, its type read off the file, no empty course, and the lecturer credited", async () => {
    renderUpload();
    chooseFile("audio/mpeg");
    typeTitle("שיעור בגמרא");
    fireEvent.click(screen.getByRole("button", { name: "העלאה" }));
    await waitFor(() => expect(mediaApi.upload).toHaveBeenCalled());
    // A lecturer filing into no course is the lesson's lecturer (lecturerIdFor).
    expect(sent()).toEqual({ file: "shiur.mp3", title: "שיעור בגמרא", description: "", mediaType: "audio", lecturerId: "5" });
  });

  test("a success closes the dialog and asks about tags for the untagged lesson", async () => {
    const store = renderUpload();
    chooseFile();
    typeTitle("שיעור");
    fireEvent.click(screen.getByRole("button", { name: "העלאה" }));
    await waitFor(() => expect(mediaApi.tagSuggestions).toHaveBeenCalledWith(41));
    expect(store.getState().ui.isUploadOpen).toBe(false);
    expect(await screen.findByTestId("suggest")).toHaveAttribute("data-item", "41");
    expect(screen.getByTestId("suggest")).toHaveAttribute("data-count", "1");
  });

  test("a failure keeps the dialog, the file and the title, and asks nothing about tags", async () => {
    mediaApi.upload.mockRejectedValue(new Error("413"));
    const store = renderUpload();
    chooseFile();
    typeTitle("שיעור ארוך");
    fireEvent.click(screen.getByRole("button", { name: "העלאה" }));
    await waitFor(() => expect(mediaApi.upload).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole("button", { name: "העלאה" })).toBeEnabled());
    expect(store.getState().ui.isUploadOpen).toBe(true);
    expect(screen.getByLabelText(/כותרת/)).toHaveValue("שיעור ארוך");
    expect(mediaApi.tagSuggestions).not.toHaveBeenCalled();
  });
});

describe("the tag question after it", () => {
  const upload = async () => {
    const store = renderUpload();
    chooseFile();
    typeTitle("שיעור");
    fireEvent.click(screen.getByRole("button", { name: "העלאה" }));
    await screen.findByTestId("suggest");
    return store;
  };

  test("saving the tags writes them and says so", async () => {
    const store = await upload();
    fireEvent.click(screen.getByText("save-tags"));
    await waitFor(() => expect(mediaApi.update).toHaveBeenCalledWith(41, { tagIds: [3], tags: ["חדש"] }));
    await waitFor(() => expect(notices(store)).toContain("התגיות נשמרו"));
    await waitFor(() => expect(screen.queryByTestId("suggest")).not.toBeInTheDocument());
  });

  test("a refused save says so and keeps the question open", async () => {
    mediaApi.update.mockRejectedValue(new Error("500"));
    const store = await upload();
    fireEvent.click(screen.getByText("save-tags"));
    await waitFor(() => expect(notices(store)).toMatch(/error/));
    expect(screen.getByTestId("suggest")).toBeInTheDocument();
  });

  // As text: the thunk rejects with { message, code }, and the toast carried the
  // object until it was turned into a sentence.
  test("a refused save says why in Hebrew, as text", async () => {
    mediaApi.update.mockRejectedValue(Object.assign(new Error("Request failed"), {
      response: { status: 422, data: { message: "Validation failed", code: "SOMETHING_UNKNOWN" } },
    }));
    const store = await upload();
    fireEvent.click(screen.getByText("save-tags"));
    await waitFor(() => expect(store.getState().notification.message).toBe("שמירת התגיות נכשלה"));
  });

  test("skipping closes it", async () => {
    await upload();
    fireEvent.click(screen.getByText("skip-tags"));
    expect(screen.queryByTestId("suggest")).not.toBeInTheDocument();
  });
});

// UI_UX_FIXES 4.12: a file dropped on the area is picked like a chosen one,
// its type is read off it and can still be changed; other kinds are refused.
describe("dropping a file", () => {
  const drop = (file) =>
    fireEvent.drop(screen.getByRole("button", { name: /גררו לכאן קובץ/ }), { dataTransfer: { files: [file] } });

  test("is picked, and its type is read off it", () => {
    renderUpload();
    drop(new File(["x"], "shiur.mp3", { type: "audio/mpeg" }));
    expect(screen.getByText("shiur.mp3")).toBeInTheDocument();
    expect(screen.getByText("זוהה אוטומטית לפי הקובץ. אפשר לשנות.")).toBeInTheDocument();
  });

  test("of a kind that cannot be uploaded is refused with a notice", () => {
    const store = renderUpload();
    drop(new File(["x"], "pic.png", { type: "image/png" }));
    expect(screen.queryByText("pic.png")).not.toBeInTheDocument();
    expect(notices(store)).toContain("אפשר להעלות רק וידאו");
  });
});

describe("several files at once", () => {
  const audio = (name) => new File(["x"], name, { type: "audio/mpeg" });
  const choose = (...files) => fireEvent.change(document.getElementById("media-file-input"), { target: { files } });
  const rows = () => within(screen.getByRole("list", { name: "הקבצים להעלאה" })).getAllByRole("listitem");
  const titles = () => mediaApi.upload.mock.calls.map(([form]) => form.get("title"));
  const press = (name) => fireEvent.click(screen.getByRole("button", { name }));

  test("a row each with a title from the file's name, and one title field gone from the form", () => {
    renderUpload();
    choose(audio("ברכות_א.mp3"), new File(["x"], "דף.pdf", { type: "application/pdf" }));
    expect(rows()).toHaveLength(2);
    expect(screen.getByLabelText(/כותרת עבור ברכות_א.mp3/)).toHaveValue("ברכות א");
    expect(screen.queryByLabelText(/^כותרת( \*)?$/)).toBeNull();
    expect(screen.queryByLabelText(/תיאור/)).toBeNull();
  });

  test("each is sent under its own title, one at a time, then the dialog closes and no tags are asked", async () => {
    let finish;
    mediaApi.upload.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const store = renderUpload();
    choose(audio("א.mp3"), audio("ב.mp3"));
    fireEvent.change(screen.getByLabelText(/כותרת עבור ב.mp3/), { target: { value: "שיעור שני" } });
    press("העלאה");
    await waitFor(() => expect(titles()).toEqual(["א"]));
    finish({ id: 40, title: "א", tags: [] });
    await waitFor(() => expect(titles()).toEqual(["א", "שיעור שני"]));
    await waitFor(() => expect(store.getState().ui.isUploadOpen).toBe(false));
    expect(store.getState().notification.message).toBe("שני קבצים הועלו");
    expect(store.getState().media.items).toHaveLength(2);
    expect(mediaApi.tagSuggestions).not.toHaveBeenCalled();
  });

  test("one that fails stays with its reason, the rest go on, and only it is sent again", async () => {
    mediaApi.upload.mockRejectedValueOnce(new Error("down"));
    const store = renderUpload();
    choose(audio("א.mp3"), audio("ב.mp3"));
    press("העלאה");
    expect(await screen.findByRole("button", { name: "ניסיון חוזר" })).toBeEnabled();
    expect(titles()).toEqual(["א", "ב"]);
    expect(store.getState().ui.isUploadOpen).toBe(true);
    expect(within(rows()[1]).getByText(/הועלה/)).toBeInTheDocument();
    press("ניסיון חוזר");
    await waitFor(() => expect(titles()).toEqual(["א", "ב", "א"]));
    await waitFor(() => expect(store.getState().ui.isUploadOpen).toBe(false));
  });

  test("stopping lets the file on its way finish and sends no other", async () => {
    let finish;
    mediaApi.upload.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const store = renderUpload();
    choose(audio("א.mp3"), audio("ב.mp3"));
    press("העלאה");
    fireEvent.click(await screen.findByRole("button", { name: "עצירה אחרי הקובץ הנוכחי" }));
    finish({ id: 40, title: "א", tags: [] });
    expect(await screen.findByRole("button", { name: "העלאה" })).toBeEnabled();
    expect(titles()).toEqual(["א"]);
    expect(store.getState().ui.isUploadOpen).toBe(true);
  });

  test("a row can be taken off, one of a wrong kind is refused, and an empty title holds it back", () => {
    const store = renderUpload();
    choose(audio("א.mp3"), audio("ב.mp3"), new File(["x"], "pic.png", { type: "image/png" }));
    expect(rows()).toHaveLength(2);
    expect(notices(store)).toContain("אפשר להעלות רק וידאו");
    press("הסרת א.mp3");
    expect(rows()).toHaveLength(1);
    fireEvent.change(screen.getByLabelText(/כותרת עבור ב.mp3/), { target: { value: " " } });
    expect(screen.getByRole("button", { name: "העלאה" })).toBeDisabled();
  });
});
