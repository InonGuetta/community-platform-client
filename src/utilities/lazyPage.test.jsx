// @vitest-environment jsdom
import { Component } from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { lazyPage, shouldReloadFor } from "./lazyPage";

afterEach(cleanup);

const Pending = () => <p>loading</p>;
const show = (Page) => render(<Page name="Rav" />);
const pageModule = { default: ({ name }) => <p>page of {name}</p> };

describe("lazyPage", () => {
  it("shows the loading state, then the page with its props", async () => {
    show(lazyPage(async () => pageModule, Pending));
    expect(screen.getByText("loading")).toBeTruthy();
    expect(await screen.findByText("page of Rav")).toBeTruthy();
  });

  it("draws a preloaded page at once, and fetches it only once", async () => {
    const load = vi.fn(async () => pageModule);
    const Page = lazyPage(load, Pending);
    await Page.preload();
    show(Page);
    expect(screen.getByText("page of Rav")).toBeTruthy();
    expect(screen.queryByText("loading")).toBeNull();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("a preload that fails is silent, and the visit tries again", async () => {
    const load = vi.fn().mockRejectedValueOnce(new TypeError("offline")).mockResolvedValue(pageModule);
    const Page = lazyPage(load, Pending);
    await expect(Page.preload()).resolves.toBeUndefined();
    show(Page);
    expect(await screen.findByText("page of Rav")).toBeTruthy();
  });
});

describe("a page whose file cannot be had", () => {
  it("reaches the error boundary", async () => {
    class Boundary extends Component {
      state = { err: null };
      static getDerivedStateFromError(err) { return { err }; }
      render() { return this.state.err ? <p>broke: {this.state.err.message}</p> : this.props.children; }
    }
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const Page = lazyPage(vi.fn().mockRejectedValue(new Error("no file")), Pending);
    render(<Boundary><Page /></Boundary>);
    expect(await screen.findByText("broke: no file")).toBeTruthy();
    vi.restoreAllMocks();
  });
});

describe("a page's file that is gone after a deploy", () => {
  const storage = () => {
    const kept = {};
    return { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } };
  };
  const NOW = 1_800_000_000_000;

  it("reloads once, not in a loop, and again for a later deploy", () => {
    const s = storage();
    expect(shouldReloadFor({ online: true, storage: s, now: NOW })).toBe(true);
    expect(shouldReloadFor({ online: true, storage: s, now: NOW + 5_000 })).toBe(false);
    expect(shouldReloadFor({ online: true, storage: s, now: NOW + 3_600_000 })).toBe(true);
  });

  it("does not reload with no network, or with no storage to count by", () => {
    expect(shouldReloadFor({ online: false, storage: storage(), now: NOW })).toBe(false);
    const blocked = { getItem: () => { throw new Error("denied"); } };
    expect(shouldReloadFor({ online: true, storage: blocked, now: NOW })).toBe(false);
  });
});
