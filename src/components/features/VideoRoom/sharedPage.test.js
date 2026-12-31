// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { changedTiles, createPageSender, showPages } from "./sharedPage";

// The shared page as pictures (PRD LIVE-9): what is sent again, to whom and in
// what order, and what is drawn. The pictures themselves need a real browser.

describe("what changed on a page", () => {
  const [width, height] = [600, 200]; // 3 tiles across, 2 down
  const blank = () => new Uint32Array(width * height);

  it("is all of it at first, then only the tiles that differ", () => {
    expect(changedTiles({ width, height, pixels: blank(), before: null })).toHaveLength(6);
    expect(changedTiles({ width, height, pixels: blank(), before: blank() })).toEqual([]);
    const pixels = blank();
    pixels[0] = 1; // the first corner
    pixels[width * height - 1] = 1; // the last, in a tile cut by both edges
    expect(changedTiles({ width, height, pixels, before: blank() })).toEqual([{ x: 0, y: 0 }, { x: 512, y: 144 }]);
  });
});

// A channel whose line is as fast as the test makes it: `flush` is its bytes going out.
const channel = ({ open = true, fast = true } = {}) => {
  const target = new EventTarget();
  return Object.assign(target, {
    readyState: open ? "open" : "connecting", bufferedAmount: 0, sent: [],
    send(message) {
      this.sent.push(message.length === 0 ? "none" : String.fromCharCode(...message));
      if (!fast) this.bufferedAmount += 100_000;
    },
    flush() { this.bufferedAmount = 0; this.dispatchEvent(new Event("bufferedamountlow")); },
    become(state) { this.readyState = state; this.dispatchEvent(new Event(state === "open" ? "open" : "close")); },
  });
};
const tile = (place, text) => ({ place, message: new TextEncoder().encode(text) });
const settle = () => vi.advanceTimersByTimeAsync(0);

describe("giving each listener what they lack", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("sends the page to everyone, and then only what changed", async () => {
    const pages = createPageSender();
    const [a, b] = [channel(), channel()];
    pages.add(a);
    pages.add(b);
    expect(pages.audience()).toBe(2);
    pages.show([tile("0,0", "A1"), tile("256,0", "B1")], true);
    await settle();
    pages.show([tile("256,0", "B2")], false);
    await settle();
    expect(a.sent).toEqual(["A1", "B1", "B2"]);
    expect(b.sent).toEqual(a.sent);
  });

  it("gives someone who came later the page as it is now", async () => {
    const pages = createPageSender();
    pages.show([tile("0,0", "A1"), tile("256,0", "B1")], true);
    pages.show([tile("0,0", "A2")], false);
    const late = channel({ open: false });
    pages.add(late);
    await settle();
    expect(late.sent).toEqual([]);
    late.become("open");
    await settle();
    expect(late.sent.sort()).toEqual(["A2", "B1"]);
  });

  it("skips what was replaced while a slow line was busy", async () => {
    const pages = createPageSender();
    const slow = channel({ fast: false });
    pages.add(slow);
    pages.show([tile("0,0", "A1")], true);
    await settle();
    pages.show([tile("0,0", "A2")], false);
    pages.show([tile("0,0", "A3")], false);
    slow.flush();
    await settle();
    expect(slow.sent).toEqual(["A1", "A3"]);
  });

  it("sends nothing of a page that was replaced whole", async () => {
    const pages = createPageSender();
    const slow = channel({ fast: false });
    pages.add(slow);
    pages.show([tile("0,0", "A1"), tile("999,0", "old")], true);
    await settle();
    pages.show([tile("0,0", "new")], true);
    slow.flush();
    await settle();
    slow.flush();
    await settle();
    expect(slow.sent).toEqual(["A1", "new"]);
  });

  it("does not let slow lines keep the others waiting", async () => {
    const pages = createPageSender();
    const slow = Array.from({ length: 40 }, () => channel({ fast: false }));
    const last = channel();
    [...slow, last].forEach((c) => pages.add(c));
    pages.show([tile("0,0", "A1")], true);
    await settle();
    expect(last.sent).toEqual([]); // their turn has not come
    await vi.advanceTimersByTimeAsync(20_000);
    expect(last.sent).toEqual(["A1"]);
  });

  it("says when there is no page any more, and forgets whoever left", async () => {
    const pages = createPageSender();
    const [a, gone] = [channel(), channel()];
    pages.add(a);
    pages.add(gone);
    gone.become("closed");
    pages.show([tile("0,0", "A1")], true);
    await settle();
    pages.clear();
    expect(a.sent).toEqual(["A1", "none"]);
    expect(gone.sent).toEqual([]);
    expect(pages.audience()).toBe(1);
    const late = channel();
    pages.add(late);
    await settle();
    expect(late.sent).toEqual([]);
  });
});

describe("drawing what arrives", () => {
  const drawn = [];
  beforeEach(() => {
    drawn.length = 0;
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: ({ text }, x, y) => drawn.push([text, x, y]) });
    vi.stubGlobal("createImageBitmap", (blob) => new Promise((resolve) => {
      const reader = new FileReader(); // jsdom's Blob has no text()
      reader.onload = () => resolve({ text: reader.result, close() {} });
      reader.readAsText(blob);
    }));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  const message = (width, height, x, y, text) => {
    const bytes = new Uint8Array(8 + text.length);
    new Uint16Array(bytes.buffer, 0, 4).set([width, height, x, y]);
    bytes.set(new TextEncoder().encode(text), 8);
    return bytes.buffer;
  };

  it("puts each tile in its place on one page, a new page when the size changes, and none at the end", async () => {
    const line = channel();
    const shown = [];
    const problem = vi.fn();
    showPages(line, (page) => shown.push(page && [page.width, page.height]), problem);
    const arrive = (data) => line.dispatchEvent(Object.assign(new Event("message"), { data }));
    arrive(message(1280, 720, 0, 0, "a"));
    arrive(message(1280, 720, 256, 144, "b"));
    arrive(message(800, 600, 0, 0, "c"));
    arrive(new ArrayBuffer(0));
    await vi.waitFor(() => expect(shown).toEqual([[1280, 720], [800, 600], null]));
    expect(drawn).toEqual([["a", 0, 0], ["b", 256, 144], ["c", 0, 0]]);
    expect(problem).not.toHaveBeenCalled();
  });
});
