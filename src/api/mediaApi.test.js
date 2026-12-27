import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import axiosInstance from "../utilities/axiosInstance";
import { mediaApi } from "./mediaApi";

// The archive's first answers, asked for before its page is drawn. What matters
// is that an early answer is used once and never in place of a newer one.
vi.mock("../utilities/axiosInstance", () => ({ default: { get: vi.fn() } }));

const get = axiosInstance.get;
const countOf = (url) => get.mock.calls.filter(([called]) => called === url).length;

beforeEach(() => {
  vi.useFakeTimers();
  let n = 0;
  get.mockReset().mockImplementation(async (url) => ({ data: `${url} #${++n}` }));
});
afterEach(async () => {
  // Nothing early is left for the next test.
  await Promise.all([mediaApi.getAll(), mediaApi.history()]);
  vi.useRealTimers();
});

describe("startArchive", () => {
  it("hands its answers to the page's first requests, and only to those", async () => {
    mediaApi.startArchive();
    expect(await mediaApi.getAll({})).toBe("/media/get-all #1");
    expect(await mediaApi.history()).toBe("/media/history #2");
    expect(get).toHaveBeenCalledTimes(2);
    expect(await mediaApi.getAll({})).toBe("/media/get-all #3");
  });

  it("is never the answer to a filtered list or a next page", async () => {
    mediaApi.startArchive();
    await mediaApi.getAll({ search: "תפילה" });
    await mediaApi.getAll({}, { cursor: "c24" });
    expect(countOf("/media/get-all")).toBe(3);
    expect(get).toHaveBeenLastCalledWith("/media/get-all", { params: { cursor: "c24" } });
  });

  it("is dropped when it is no longer fresh", async () => {
    mediaApi.startArchive();
    vi.advanceTimersByTime(11_000);
    await mediaApi.getAll({});
    expect(countOf("/media/get-all")).toBe(2);
  });

  it("asks again when the early request failed — before signing in, say", async () => {
    get.mockRejectedValueOnce(new Error("401"));
    mediaApi.startArchive();
    expect(await mediaApi.getAll({})).toMatch("/media/get-all");
    expect(countOf("/media/get-all")).toBe(2);
  });
});
