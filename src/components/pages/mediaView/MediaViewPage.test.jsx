// @vitest-environment jsdom
import { test, expect, describe, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

// The page is a pure function of what its controller returns — that is what
// pulling the dispatches and selectors out bought, and it is why this file needs
// no store and no network (a router only for the header's links). Mock the one module and the whole page
// becomes a table-driven test.
//
// What is worth asserting here is the branching that the eye cannot check: which
// tabs exist for which media type, and which of the four AI/edit affordances a
// given viewer is offered. Both are decided by flags, both are silent when
// wrong — a document that offers "תמלול" opens an editor for a transcript that
// does not exist, and a viewer offered a button they cannot use gets a 403.
const controller = vi.hoisted(() => vi.fn());
vi.mock("./useMediaViewPageController", () => ({ default: controller }));

// Neither is renderable here: one loads a media file, the other reaches for the
// store. Their own behaviour is not what this file is about.
//
// forwardRef, not a plain function: the page hands the player a ref so the
// chapters list can seek it. A plain component would still render, but React
// warns on every test and a log full of warnings is a log nobody reads.
vi.mock("../../features/MediaPlayer/MediaPlayer", async () => {
  const { forwardRef } = await import("react");
  return { default: forwardRef((props, ref) => <div ref={ref} data-testid="player" />) };
});
// A document is the uploaded file itself. The extracted-text reader that used
// to stand in front of it is gone, so the page mounts TextViewer directly again.
vi.mock("./componentsMediaView/TextViewer", () => ({
  default: () => <div data-testid="text-viewer" />,
}));
vi.mock("../../features/TranscriptEditor/TranscriptEditor", () => ({
  default: () => <div data-testid="transcript-editor" />,
}));
vi.mock("./componentsMediaView/NotesPanel", () => ({
  default: () => <div data-testid="notes-panel" />,
}));
// The actions bar asks whether the lesson is public (PRD COM-3b) through a hook
// that reads the store; its own behaviour is tested in GuestLessonPage.test.
vi.mock("./usePublicLink", () => ({
  default: () => ({ isPublic: false, isPublished: true, canManage: false, busy: false, toggle: () => {}, url: "" }),
}));
// These two call useDispatch themselves — legitimately, they own their own
// actions — which would otherwise demand a real store to render the page at all.
// Their behaviour belongs to their own tests, not to this file.
vi.mock("../../features/DownloadMenu/DownloadMenu", () => ({
  default: () => <div data-testid="download-menu" />,
}));
vi.mock("./componentsMediaView/ShareDialog", () => ({
  default: () => <div data-testid="share-dialog" />,
}));
vi.mock("./componentsMediaView/SaveMenu", () => ({
  default: () => <div data-testid="save-menu" />,
}));
// Owns its own dispatches (the notes slice), so it would need a store too. What
// matters here is only that the page puts it under the lesson, for both kinds.
vi.mock("./componentsMediaView/LessonNotebook", () => ({
  default: ({ isText }) => <div data-testid="lesson-notebook" data-text={String(isText)} />,
}));

// Owns its own dispatches through useAIDiscussionController. Its behaviour has
// its own test; here only where it sits, and what it is handed, matters.
vi.mock("./componentsMediaView/AIDiscussion/AIDiscussionPanel", () => ({
  default: ({ isText, onSeek, onOpenPage }) => (
    <div data-testid="discussion-panel" data-text={String(isText)}>
      <button type="button" disabled={!onSeek} onClick={() => onSeek(754)}>seek-754</button>
      <button type="button" disabled={!onOpenPage} onClick={() => onOpenPage(47)}>page-47</button>
    </div>
  ),
}));

import MediaViewPage from "./MediaViewPage";

const audio = { id: 7, title: "שיעור בהלכות שבת", media_type: "audio", duration_seconds: 3600 };
const video = { id: 8, title: "שיחה ליום כיפור", media_type: "video", duration_seconds: 1200 };
const book = { id: 9, title: "ספר", media_type: "text" };

const state = (over = {}) => ({
  media: audio,
  transcript: { status: "done", ai_summary: "סיכום", chunks: [{ id: 1 }], ai_key_points: ["א"] },
  bookmarks: [],
  seekOnReady: 0,
  currentTime: 0,
  handlePlayerProgress: vi.fn(),
  handleCreateBookmark: vi.fn(),
  isLiked: false,
  toggleLike: vi.fn(),
  isSaved: false,
  toggleSave: vi.fn(),
  generatingHeadings: false,
  generateHeadings: vi.fn(),
  generatingSummary: false,
  generateSummary: vi.fn(),
  isText: false,
  keyPointHeadings: [],
  canEditTranscript: false,
  canGenerateHeadings: true,
  pollingStalled: false,
  retryPolling: vi.fn(),
  ...over,
});

const renderPage = (over = {}) => {
  const value = state(over);
  controller.mockReturnValue(value);
  render(<MemoryRouter><MediaViewPage /></MemoryRouter>);
  return value;
};

beforeEach(() => controller.mockReset());

test("shows a spinner rather than a broken page while the media is still loading", () => {
  renderPage({ media: null });
  expect(screen.getByRole("progressbar")).toBeInTheDocument();
  expect(screen.queryByRole("tab")).not.toBeInTheDocument();
});

// The tab set is built as a list precisely so a document can drop two of them.
// Hard-coded indices used to point at the wrong panel the moment the set changed.
describe("which tabs a media type offers", () => {
  // "דיון עם AI" is last in the list — to the LEFT of "סימניות" in this
  // right-to-left row, which is where it was asked to be.
  test("audio and video get all five, the discussion last", () => {
    renderPage({ media: audio, isText: false });
    expect(screen.getAllByRole("tab").map((t) => t.textContent))
      .toEqual(["סיכום", "פרקים", "תמלול", "סימניות", "דיון עם AI"]);
  });

  // A book has no timeline to place a chapter on and no transcript to edit.
  test("a document drops chapters and transcript, and keeps the discussion", () => {
    renderPage({ media: book, isText: true });
    expect(screen.getAllByRole("tab").map((t) => t.textContent))
      .toEqual(["סיכום", "סימניות", "דיון עם AI"]);
  });

  test("a recording's discussion seeks the player, and has no reader to open", async () => {
    renderPage({ media: audio, isText: false });
    await userEvent.click(screen.getByRole("tab", { name: "דיון עם AI" }));
    expect(screen.getByRole("button", { name: "seek-754" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "page-47" })).toBeDisabled();
  });

  // A book has no player; handing it one would let a hit seek nothing. What it
  // has is the reader, turned through the same bookmark shape `?page=` uses.
  test("a book's discussion opens pages in the reader, and has no player", async () => {
    const jumpToBookmark = vi.fn();
    renderPage({ media: book, isText: true, jumpToBookmark });
    await userEvent.click(screen.getByRole("tab", { name: "דיון עם AI" }));
    expect(screen.getByTestId("discussion-panel").dataset.text).toBe("true");
    expect(screen.getByRole("button", { name: "seek-754" })).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "page-47" }));
    expect(jumpToBookmark).toHaveBeenCalledWith({ page_number: 47 });
  });

  test("the player is only rendered for playable media", () => {
    renderPage({ media: audio, isText: false });
    expect(screen.getByTestId("player")).toBeInTheDocument();
    expect(screen.queryByTestId("text-viewer")).not.toBeInTheDocument();
  });

  // A document gets the READER — the extracted text, which is the only view a
  // bookmark can be placed in. The original file is still reachable through the
  // reader's own toggle; that belongs to the reader's tests, not this one.
  test("a document gets the reader instead", () => {
    renderPage({ media: book, isText: true });
    expect(screen.getByTestId("text-viewer")).toBeInTheDocument();
    expect(screen.queryByTestId("player")).not.toBeInTheDocument();
  });
});

// Redesign v4 (screens 20, 26): back link, kicker, the title as the one H1,
// "מרצה: X" — and the draft / public badge only when the controller says this
// viewer may see it ("תצוגת מנהל" on, and allowed to manage the lesson).
describe("the lesson header", () => {
  test("leads back to the archive and names the kind of lesson", () => {
    renderPage({ media: { ...audio, creator_name: "הרב כהן" } });
    expect(screen.getByRole("link", { name: /דף הבית/ })).toHaveAttribute("href", "/archive");
    expect(screen.getByText("שיעור שמע")).toBeInTheDocument();
    expect(screen.getByText(/מרצה:/)).toHaveTextContent("מרצה: הרב כהן");
  });

  test("the title is the page's heading, without a trailing full stop", () => {
    renderPage({ media: { ...audio, title: "שמירת הברית." } });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^שמירת הברית$/);
  });

  test("a video is a video lesson", () => {
    renderPage({ media: video });
    expect(screen.getByText("שיעור וידאו")).toBeInTheDocument();
  });

  test("a draft shows its badge when the viewer may see it", () => {
    renderPage({ media: { ...audio, is_published: false }, showStatusBadge: true });
    expect(screen.getByText("טיוטה")).toBeInTheDocument();
  });

  test("and not with the admin view off, or to anyone else", () => {
    renderPage({ media: { ...audio, is_published: false }, showStatusBadge: false });
    expect(screen.queryByText("טיוטה")).not.toBeInTheDocument();
  });

  test("a public lesson says so, to the same viewers", () => {
    renderPage({ media: { ...audio, is_published: true, is_public: true }, showStatusBadge: true });
    expect(screen.getByText("ציבורי")).toBeInTheDocument();
  });
});

// The cover art stands over the audio player card; a video has its picture.
describe("the media column", () => {
  test("an audio lesson shows its cover art above the player", () => {
    renderPage({ media: audio });
    expect(screen.getByTestId("cover-art")).toBeInTheDocument();
    expect(screen.getByTestId("player")).toBeInTheDocument();
  });

  test("a video shows no cover art", () => {
    renderPage({ media: video });
    expect(screen.queryByTestId("cover-art")).not.toBeInTheDocument();
    expect(screen.getByTestId("player")).toBeInTheDocument();
  });
});

describe("the like button", () => {
  test("reads its state out, and asks the controller to flip it", async () => {
    const { toggleLike } = renderPage({ isLiked: false });
    const button = screen.getByRole("button", { name: /לייק/ });
    expect(button).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(button);
    expect(toggleLike).toHaveBeenCalledOnce();
  });

  test("says something different once liked", () => {
    renderPage({ isLiked: true });
    const button = screen.getByRole("button", { name: /אהבתי/ });
    expect(button).toHaveAttribute("aria-pressed", "true");
  });
});

// Saving is a split control, and the split is the part worth asserting: the wide
// half must toggle the save and the caret must NOT — a caret wired to the same
// handler would file nothing and silently unsave instead, which looks identical
// until it happens to you.
describe("the save button", () => {
  test("reads its state out, and asks the controller to flip it", async () => {
    const { toggleSave } = renderPage({ isSaved: false });
    const button = screen.getByRole("button", { name: /שמירה$/ });
    expect(button).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(button);
    expect(toggleSave).toHaveBeenCalledOnce();
  });

  test("says something different once saved", () => {
    renderPage({ isSaved: true });
    expect(screen.getByRole("button", { name: /נשמר/ })).toHaveAttribute("aria-pressed", "true");
  });

  test("the lists caret is a separate target that does not toggle the save", async () => {
    const { toggleSave } = renderPage({ isSaved: false });
    await userEvent.click(screen.getByRole("button", { name: "הוספה לרשימת שיעורים" }));
    expect(toggleSave).not.toHaveBeenCalled();
  });
});

// "Generate summary" restarts the pipeline. For audio that means re-buying a
// three-hour Whisper transcription, which is not what the button should mean —
// so it is offered for documents only, and only to someone allowed to write.
describe("who is offered the summary action", () => {
  const generateButton = () => screen.queryByRole("button", { name: /הפקת סיכום/ });

  test("a document, for someone who may edit it", () => {
    renderPage({ media: book, isText: true, canEditTranscript: true, transcript: null });
    expect(generateButton()).toBeInTheDocument();
  });

  test("not for a viewer who may not edit", () => {
    renderPage({ media: book, isText: true, canEditTranscript: false, transcript: null });
    expect(generateButton()).not.toBeInTheDocument();
  });

  test("not for audio, however privileged the viewer", () => {
    renderPage({ media: audio, isText: false, canEditTranscript: true, transcript: null });
    expect(generateButton()).not.toBeInTheDocument();
  });
});

// The lesson's own notebook sits under it, whatever kind of lesson it is — and
// is told which kind, because a note on a book carries no moment in time.
describe("the lesson notebook", () => {
  test("is under a recording, told it is not a book", () => {
    renderPage({ media: audio, isText: false });
    expect(screen.getByTestId("lesson-notebook")).toHaveAttribute("data-text", "false");
  });

  test("is under a book, told it is one", () => {
    renderPage({ media: book, isText: true });
    expect(screen.getByTestId("lesson-notebook")).toHaveAttribute("data-text", "true");
  });
});

// In the summary tab, after the key points — the same chips the archive card shows.
describe("the tags in the summary tab", () => {
  test("shows every tag of the lesson", () => {
    renderPage({ media: { ...audio, tags: ["שבת", "הלכה"] } });
    const row = screen.getByTestId("summary-tags");
    expect(row).toHaveTextContent("שבת");
    expect(row).toHaveTextContent("הלכה");
  });

  test("a book shows its tags too", () => {
    renderPage({ media: { ...book, tags: ["תנ\"ך"] }, isText: true });
    expect(screen.getByTestId("summary-tags")).toHaveTextContent("תנ\"ך");
  });

  // Tags are set by hand, not by the AI, so they do not wait for a summary.
  test("shows them even before there is a summary", () => {
    renderPage({ media: { ...audio, tags: ["שבת"] }, transcript: { status: "pending" } });
    expect(screen.getByTestId("summary-tags")).toHaveTextContent("שבת");
  });

  test("no tags, no section", () => {
    renderPage({ media: { ...audio, tags: [] } });
    expect(screen.queryByTestId("summary-tags")).not.toBeInTheDocument();
  });
});

// Under the player or the reader, for every kind of lesson.
describe("the date line", () => {
  const at = "2026-09-07T10:00:00Z";

  test("a published recording says when it was published", () => {
    renderPage({ media: { ...audio, created_at: at, is_published: true } });
    expect(screen.getByTestId("media-date")).toHaveTextContent("פורסם בתאריך: 7 בספטמבר 2026");
  });

  test("a book says it too", () => {
    renderPage({ media: { ...book, created_at: at, is_published: true }, isText: true });
    expect(screen.getByTestId("media-date")).toHaveTextContent("פורסם בתאריך: 7 בספטמבר 2026");
  });

  // Only a privileged viewer sees a draft at all, and it must not claim to be
  // out. Without the badge (an owner, "תצוגת מנהל" off) the line says so.
  test("a draft without its badge says it is one, and when it was uploaded", () => {
    renderPage({ media: { ...audio, created_at: at, is_published: false }, showStatusBadge: false });
    expect(screen.getByTestId("media-date")).toHaveTextContent("טיוטה · הועלה בתאריך: 7 בספטמבר 2026");
  });

  // QA 2026-11-29 §13: with the badge on screen, "טיוטה" once — the badge's.
  test("a draft with its badge says טיוטה once", () => {
    renderPage({ media: { ...audio, created_at: at, is_published: false }, showStatusBadge: true });
    expect(screen.getByTestId("media-date")).toHaveTextContent(/^הועלה בתאריך: 7 בספטמבר 2026$/);
    expect(screen.getAllByText(/טיוטה/)).toHaveLength(1);
  });

  test("no date, no line", () => {
    renderPage({ media: { ...audio, created_at: null } });
    expect(screen.queryByTestId("media-date")).not.toBeInTheDocument();
  });
});
