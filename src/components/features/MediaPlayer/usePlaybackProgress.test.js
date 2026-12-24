// @vitest-environment jsdom
import { test, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";

// Where a reader is in a lesson, saved as it plays.

const api = vi.hoisted(() => ({ getProgress: vi.fn(), saveProgress: vi.fn() }));
vi.mock("../../../api/mediaApi", () => ({ mediaApi: api }));

import usePlaybackProgress, { SAVE_PROGRESS_EVERY_MS } from "./usePlaybackProgress";

beforeEach(() => {
  vi.useFakeTimers();
  // Still on its way, as it is while the player loads.
  api.getProgress.mockReset().mockReturnValue(new Promise(() => {}));
  api.saveProgress.mockReset().mockResolvedValue({});
});
afterEach(() => vi.useRealTimers());

test("a player that has only loaded does not wipe out the saved position", () => {
  const { result } = renderHook(() => usePlaybackProgress(7));
  result.current.reportProgress(0);
  result.current.reportProgress(0.4);
  expect(api.saveProgress).not.toHaveBeenCalled();
  // And has not used up the turn of the first real one.
  result.current.reportProgress(1.2);
  expect(api.saveProgress).toHaveBeenCalledWith(7, 1.2);
});

test("a position is saved at most every ten seconds, however often it is reported", () => {
  const { result } = renderHook(() => usePlaybackProgress(7));
  for (let at = 1; at <= 21; at += 0.25) {
    result.current.reportProgress(at);
    vi.advanceTimersByTime(250);
  }
  expect(SAVE_PROGRESS_EVERY_MS).toBe(10000);
  expect(api.saveProgress.mock.calls.map(([, at]) => at)).toEqual([1, 11, 21]);
});
