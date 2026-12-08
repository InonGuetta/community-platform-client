// @vitest-environment jsdom
import { test, expect, vi, beforeEach } from "vitest";
import { render, screen, act, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter, Routes, Route, Link, useParams } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import { buildTheme } from "../../../theme/theme";
import nowPlayingReducer, { playInBar, closeBar } from "../../../store/slicesAndThunks/nowPlayingSlice/nowPlayingSlice";
import mediaReducer from "../../../store/slicesAndThunks/mediaSlice/mediaSlice";
import offlineReducer from "../../../store/slicesAndThunks/offlineSlice/offlineSlice";

// The bottom player (D-145): mounted once beside the routes, it plays on across
// navigation, closes saving where it was, and hands the lesson over to its own
// page — the page takes the position and the bar steps aside, so one lesson is
// never in two media elements.

// A media element that is soon "ready" and keeps a seekTo, the two things
// usePlayback asks of ReactPlayer.
const seekTo = vi.hoisted(() => vi.fn());
vi.mock("react-player", async () => {
  const { forwardRef, useEffect, useImperativeHandle } = await import("react");
  return {
    default: forwardRef(({ onReady, playing, volume, muted }, ref) => {
      useImperativeHandle(ref, () => ({ seekTo }));
      // Later, as a real file loads — never in the commit that mounts it.
      useEffect(() => {
        const timer = setTimeout(() => onReady?.(), 0);
        return () => clearTimeout(timer);
      }, [onReady]);
      return <audio data-testid="bar-player" data-playing={String(Boolean(playing))} data-volume={volume} data-muted={String(muted)} />;
    }),
  };
});

const api = vi.hoisted(() => ({
  getProgress: vi.fn(),
  saveProgress: vi.fn(),
  continueWatching: vi.fn(),
}));
vi.mock("../../../api/mediaApi", () => ({
  mediaApi: { ...api, streamUrl: (id) => `/api/media/${id}/stream`, downloadUrl: (id) => `/api/media/${id}/download`, downloadAudioUrl: (id) => `/api/media/${id}/audio` },
}));

import NowPlayingBar from "./NowPlayingBar";
import MediaPlayer from "../MediaPlayer/MediaPlayer";
import { changeVolume, toggleMute } from "../../../utilities/playerVolume";
import useTakeOver from "./useTakeOver";

const audio = { id: 7, media_type: "audio", title: "שיעור בהלכות שבת", creator_name: "הרב כהן", duration_seconds: 3600 };
const video = { id: 8, media_type: "video", title: "שיחה ליום כיפור", duration_seconds: 1200 };

// The lesson page's side of the handover, and nothing else of the page.
const LessonProbe = () => {
  const { id } = useParams();
  const taken = useTakeOver(id);
  return <div data-testid="lesson-page">{taken ? JSON.stringify(taken) : "none"}</div>;
};

const renderShell = () => {
  const store = configureStore({ reducer: { nowPlaying: nowPlayingReducer, media: mediaReducer } });
  render(
    <Provider store={store}>
      <ThemeProvider theme={buildTheme("light")}>
        <MemoryRouter initialEntries={["/archive"]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Link to="/ask">ask</Link>
          <Routes>
            <Route path="/archive" element={<div data-testid="archive" />} />
            <Route path="/ask" element={<div data-testid="ask" />} />
            <Route path="/media/:id" element={<LessonProbe />} />
          </Routes>
          <NowPlayingBar />
        </MemoryRouter>
      </ThemeProvider>
    </Provider>
  );
  return store;
};

const bar = () => screen.queryByRole("region", { name: "מתנגן עכשיו" });

beforeEach(() => {
  seekTo.mockClear();
  api.getProgress.mockReset().mockResolvedValue({ last_position_seconds: 120 });
  api.saveProgress.mockReset().mockResolvedValue({});
  api.continueWatching.mockReset().mockResolvedValue([]);
});

test("nothing is shown while nothing plays", () => {
  renderShell();
  expect(bar()).toBeNull();
});

test("an audio lesson: resumes where it was saved, then plays", async () => {
  const store = renderShell();
  act(() => { store.dispatch(playInBar(audio)); });
  expect(bar()).not.toBeNull();
  expect(screen.getByText(audio.title)).toBeTruthy();
  expect(screen.getByText("הרב כהן")).toBeTruthy();
  await waitFor(() => expect(screen.getByTestId("bar-player").dataset.playing).toBe("true"));
  expect(seekTo).toHaveBeenCalledWith(120, "seconds");
  expect(screen.queryByTestId("now-playing-video")).toBeNull();
  // Every control has a name.
  for (const name of ["השהיה", "15 שניות אחורה", "15 שניות קדימה", "מהירות: 1X", "השתקה", "פתיחת דף השיעור", "סגירת הנגן"]) {
    expect(screen.getByRole("button", { name })).toBeTruthy();
  }
});

test("a video gets its window, driven by the bar", async () => {
  const store = renderShell();
  act(() => { store.dispatch(playInBar(video)); });
  expect(bar().dataset.mediaType).toBe("video");
  expect(screen.getByRole("group", { name: "הווידאו של השיעור" })).toBeTruthy();
  await waitFor(() => expect(screen.getByTestId("bar-player").dataset.playing).toBe("true"));
  await userEvent.click(screen.getByRole("button", { name: "השהיה" }));
  expect(screen.getByTestId("bar-player").dataset.playing).toBe("false");
});

test("plays on across navigation", async () => {
  const store = renderShell();
  act(() => { store.dispatch(playInBar(audio)); });
  await waitFor(() => expect(screen.getByTestId("bar-player").dataset.playing).toBe("true"));
  await userEvent.click(screen.getByRole("link", { name: "ask" }));
  expect(screen.getByTestId("ask")).toBeTruthy();
  expect(bar()).not.toBeNull();
  expect(screen.getByTestId("bar-player").dataset.playing).toBe("true");
});

test("Space plays and pauses while the bar has the focus; Escape does not close it", async () => {
  const store = renderShell();
  act(() => { store.dispatch(playInBar(audio)); });
  await waitFor(() => expect(screen.getByTestId("bar-player").dataset.playing).toBe("true"));
  bar().focus();
  fireEvent.keyDown(bar(), { key: " " });
  expect(screen.getByTestId("bar-player").dataset.playing).toBe("false");
  fireEvent.keyDown(bar(), { key: " " });
  expect(screen.getByTestId("bar-player").dataset.playing).toBe("true");
  fireEvent.keyDown(bar(), { key: "Escape" });
  expect(bar()).not.toBeNull();
});

test("closing saves the position at once", async () => {
  const store = renderShell();
  act(() => { store.dispatch(playInBar(audio)); });
  await waitFor(() => expect(seekTo).toHaveBeenCalled());
  await userEvent.click(screen.getByRole("button", { name: "סגירת הנגן" }));
  expect(bar()).toBeNull();
  expect(api.saveProgress).toHaveBeenCalledWith(7, 120);
  expect(store.getState().nowPlaying.item).toBeNull();
});

test("another item replaces the one in the bar", async () => {
  const store = renderShell();
  act(() => { store.dispatch(playInBar(audio)); });
  act(() => { store.dispatch(playInBar(video)); });
  expect(screen.queryByText(audio.title)).toBeNull();
  expect(screen.getByText(video.title)).toBeTruthy();
});

test("opening the lesson's page hands it over: the bar steps aside, the page takes the position", async () => {
  const store = renderShell();
  act(() => { store.dispatch(playInBar(audio)); });
  await waitFor(() => expect(screen.getByTestId("bar-player").dataset.playing).toBe("true"));
  await userEvent.click(screen.getByRole("button", { name: "פתיחת דף השיעור" }));
  expect(bar()).toBeNull();
  expect(screen.queryByTestId("bar-player")).toBeNull();
  const taken = JSON.parse(screen.getByTestId("lesson-page").textContent);
  expect(taken).toEqual({ id: 7, position: 120, playing: true, rate: 1 });
  // Taken once: the store no longer holds it, so a later visit resumes from the server.
  expect(store.getState().nowPlaying.handover).toBeNull();
});

// Leaving a lesson's page while it plays (the reverse of the handover): the bar
// goes on from that second and at that speed, at once — not from the saved
// position, which can be ten seconds behind.
test("a lesson arriving from its page plays on from where the page was, at its speed", async () => {
  const store = renderShell();
  act(() => { store.dispatch(playInBar({ ...audio, start: { position: 367, rate: 1.5 } })); });
  await waitFor(() => expect(screen.getByTestId("bar-player").dataset.playing).toBe("true"));
  expect(seekTo).toHaveBeenCalledWith(367, "seconds");
  expect(seekTo).not.toHaveBeenCalledWith(120, "seconds");
  expect(screen.getByRole("button", { name: "מהירות: 1.5X" })).toBeTruthy();
});

test("the download button carries the lesson page's own icon", () => {
  const store = renderShell();
  act(() => { store.dispatch(playInBar(audio)); });
  const button = screen.getByRole("button", { name: "הורדה" });
  expect(button.querySelector("svg").getAttribute("data-testid")).toBe("FileDownloadOutlinedIcon");
});

// Each player used to keep a volume of its own, starting at full: a lesson
// turned down on its page was at full again once the reader left the page. The
// bar is mounted all along, so taking the level when it mounts is not enough.
test("the volume set on the lesson's page is the bar's, and the other way round", () => {
  const store = configureStore({ reducer: { nowPlaying: nowPlayingReducer, media: mediaReducer, offline: offlineReducer } });
  const shell = (onPage) => (
    <Provider store={store}>
      <ThemeProvider theme={buildTheme("light")}>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          {onPage && <MediaPlayer url="/api/media/7/stream" media={audio} />}
          <NowPlayingBar />
        </MemoryRouter>
      </ThemeProvider>
    </Provider>
  );
  const player = () => screen.getByTestId("bar-player").dataset;
  const { rerender } = render(shell(true));
  act(() => changeVolume(0.3));
  expect(player().volume).toBe("0.3");

  rerender(shell(false));
  act(() => { store.dispatch(playInBar({ ...audio, start: { position: 60, rate: 1 } })); });
  expect(player().volume).toBe("0.3");

  // Muted in the bar, and still muted — with its level kept — on the page.
  fireEvent.click(screen.getByRole("button", { name: "השתקה" }));
  act(() => { store.dispatch(closeBar()); });
  rerender(shell(true));
  expect(player()).toMatchObject({ volume: "0.3", muted: "true" });
  act(() => { toggleMute(); changeVolume(1); });
});
