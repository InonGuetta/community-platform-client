// @vitest-environment jsdom
import { test, expect, beforeEach, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";

// The module reads what was remembered once, as the app loads.
const load = async () => {
  vi.resetModules();
  const store = await import("./playerVolume");
  const { result } = renderHook(() => store.usePlayerVolume());
  return { ...store, now: () => result.current };
};

beforeEach(() => localStorage.clear());

test("full at first, and after a reload the level it was left at", async () => {
  const first = await load();
  expect(first.now()).toMatchObject({ volume: 1, muted: false });
  act(() => first.changeVolume(0.4));
  act(() => first.toggleMute());
  expect((await load()).now()).toMatchObject({ volume: 0.4, muted: true });
});

test("unmuting brings back the level before it; from zero, the last audible one", async () => {
  const { changeVolume, toggleMute, now } = await load();
  act(() => changeVolume(0.4));
  act(() => toggleMute());
  act(() => toggleMute());
  expect(now()).toMatchObject({ volume: 0.4, muted: false });
  act(() => changeVolume(0));
  act(() => toggleMute());
  expect(now()).toMatchObject({ volume: 0.4, muted: false });
});

test("moving the slider up unmutes", async () => {
  const { changeVolume, toggleMute, now } = await load();
  act(() => toggleMute());
  act(() => changeVolume(0.6));
  expect(now()).toMatchObject({ volume: 0.6, muted: false });
});

test("nonsense in storage is full volume, not a crash", async () => {
  for (const saved of ["{", "7", '{"volume":9,"muted":"x"}']) {
    localStorage.setItem("playerVolume", saved);
    expect((await load()).now()).toMatchObject({ volume: 1, muted: false });
  }
});
