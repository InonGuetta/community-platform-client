// The page a lecturer shares, as pictures (PRD LIVE-9) — when there is no media
// server, and the lecturer's own line carries a copy to everyone.
//
// As video this was the one thing that did not work: a dense page is heavy, it
// turns for everybody at once, and on a 20 Mbps line half of fifty listeners
// had not seen one ten seconds after it was turned. A picture is made once for
// all of them and goes out in turns, which leaves the voice alone; and only
// what changed is sent again, so a mouse moving along a line of text is one
// small tile.
//
// Three pieces: watchPage looks at what is being shared, createPageSender gives
// each listener what they lack, showPages draws it at the other end. Between
// them is a data channel of the connection that carries the voice.

// A message is four 16-bit numbers — the size of the page, and where on it this
// tile goes — and the tile's picture. An empty message: no page any more.
const HEADER_BYTES = 8;
const NO_PAGE = new Uint8Array(0);

// ── The lecturer's side: what is on the page ────────────────────────────────

const TILE = { width: 256, height: 144 };
const LOOK_EVERY_MS = 500;
// How much of the picture is kept, 0–1. Small print still reads well at this,
// and what is saved is saved once for every listener.
const QUALITY = 0.3;
// The longer side of the page as it is sent. A full screen while there are few
// to send it to; with fifty, half as many bytes that everyone has in half the time.
const longestSide = (audience) => (audience <= 12 ? 1920 : audience <= 25 ? 1600 : 1280);

const isSame = ({ width, height, pixels, before }, x, y) => {
  const across = Math.min(TILE.width, width - x);
  const bottom = Math.min(y + TILE.height, height);
  for (let row = y; row < bottom; row += 1) {
    const from = row * width + x;
    for (let i = from; i < from + across; i += 1) if (pixels[i] !== before[i]) return false;
  }
  return true;
};

/**
 * Where the page is not as it was.
 * @param {{ width: number, height: number, pixels: Uint32Array, before: Uint32Array | null }} page
 *   `before`: its pixels at the last look; null for a page not seen yet
 */
export const changedTiles = (page) => {
  const changed = [];
  for (let y = 0; y < page.height; y += TILE.height) {
    for (let x = 0; x < page.width; x += TILE.width) {
      if (!page.before || !isSame(page, x, y)) changed.push({ x, y });
    }
  }
  return changed;
};

const messageFor = async (canvas, { x, y }) => {
  const { width, height } = canvas;
  const tile = new OffscreenCanvas(Math.min(TILE.width, width - x), Math.min(TILE.height, height - y));
  tile.getContext("2d", { alpha: false }).drawImage(canvas, -x, -y);
  let picture = await tile.convertToBlob({ type: "image/webp", quality: QUALITY });
  // Safari writes no WebP, and answers with a PNG of many times the weight.
  if (picture.type !== "image/webp") picture = await tile.convertToBlob({ type: "image/jpeg", quality: QUALITY });
  const message = new Uint8Array(HEADER_BYTES + picture.size);
  new Uint16Array(message.buffer, 0, 4).set([width, height, x, y]);
  message.set(new Uint8Array(await picture.arrayBuffer()), HEADER_BYTES);
  return { place: `${x},${y}`, message };
};

/**
 * Look at a shared screen for as long as it is shared.
 * @param {object} args
 * @param {MediaStreamTrack} args.track
 * @param {() => number} args.audience  how many it is sent to
 * @param {(tiles: { place: string, message: Uint8Array }[], whole: boolean) => void} args.onChange
 *   `whole`: a page of another size, and nothing of the last one stays
 * @param {(err: any) => void} args.onProblem
 * @returns {() => void}  stop looking
 */
export const watchPage = ({ track, audience, onChange, onProblem }) => {
  const video = document.createElement("video");
  video.muted = true;
  video.srcObject = new MediaStream([track]);
  video.play()?.catch(onProblem);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
  let before = null;
  let looking = false;
  let stopped = false;

  const look = async () => {
    if (looking || !video.videoWidth) return;
    looking = true;
    try {
      const scale = Math.min(1, longestSide(audience()) / Math.max(video.videoWidth, video.videoHeight));
      const width = Math.round(video.videoWidth * scale);
      const height = Math.round(video.videoHeight * scale);
      if (canvas.width !== width || canvas.height !== height) {
        Object.assign(canvas, { width, height });
        context.imageSmoothingQuality = "high"; // forgotten with every change of size
        before = null;
      }
      const whole = !before;
      context.drawImage(video, 0, 0, width, height);
      const pixels = new Uint32Array(context.getImageData(0, 0, width, height).data.buffer);
      const changed = changedTiles({ width, height, pixels, before });
      before = pixels;
      if (changed.length === 0) return;
      const tiles = await Promise.all(changed.map((tile) => messageFor(canvas, tile)));
      if (!stopped) onChange(tiles, whole);
    } catch (err) {
      before = null; // whatever was missed is sent with the next look
      onProblem(err);
    } finally {
      looking = false;
    }
  };
  const timer = setInterval(look, LOOK_EVERY_MS);

  return () => {
    stopped = true;
    clearInterval(timer);
    video.srcObject = null;
  };
};

// ── The lecturer's side: who still lacks what ───────────────────────────────

// Served at one time. All of them at once, and everyone waits for everyone; one
// at a time, and everyone waits for the slowest line.
const AT_ONCE = 6;
// How long somebody slow keeps a place that others are waiting for.
const PATIENCE_MS = 2000;
// Handed to the connection ahead of what it has sent. Little: a tile not handed
// over yet can still be replaced by a newer one.
const AHEAD_BYTES = 64 * 1024;

// Until no more than `level` bytes wait to be sent, or there is nobody to send to.
const drained = (channel, level) => new Promise((resolve) => {
  if (channel.bufferedAmount <= level || channel.readyState !== "open") return resolve();
  const done = () => {
    channel.removeEventListener("bufferedamountlow", done);
    channel.removeEventListener("close", done);
    resolve();
  };
  channel.bufferedAmountLowThreshold = level;
  channel.addEventListener("bufferedamountlow", done);
  channel.addEventListener("close", done);
});

/**
 * Everyone is sent the newest of what they lack, in turns. A page that turned
 * twice while somebody waited reaches them once.
 */
export const createPageSender = () => {
  const latest = new Map(); // where on the page → its message
  const listeners = new Map(); // channel → { lacks: Set of places, served: boolean }
  const waiting = new Set();
  let busy = 0;

  const serve = async (channel, { lacks }) => {
    for (const place of [...lacks]) {
      if (channel.readyState !== "open") return;
      lacks.delete(place);
      if (!latest.has(place)) continue; // another page meanwhile
      channel.send(latest.get(place));
      await drained(channel, AHEAD_BYTES);
    }
    await drained(channel, 0);
  };

  const wait = (channel) => {
    const listener = listeners.get(channel);
    if (listener?.lacks.size > 0 && !listener.served && channel.readyState === "open") waiting.add(channel);
  };

  const next = () => {
    while (busy < AT_ONCE && waiting.size > 0) {
      const [channel] = waiting;
      const listener = listeners.get(channel);
      waiting.delete(channel);
      listener.served = true;
      busy += 1;
      // A channel that closes under a send throws: they are gone, and that is all.
      const served = serve(channel, listener).catch(() => {}).then(() => {
        listener.served = false;
        wait(channel);
        next();
      });
      const patience = new Promise((resolve) => { setTimeout(resolve, PATIENCE_MS); });
      Promise.race([served, patience]).then(() => {
        busy -= 1;
        next();
      });
    }
  };

  return {
    /** Someone who will be sent the page: whatever there is of it now, and what changes. */
    add(channel) {
      listeners.set(channel, { lacks: new Set(latest.keys()), served: false });
      const start = () => { wait(channel); next(); };
      if (channel.readyState === "open") start();
      else channel.addEventListener("open", start);
    },

    audience: () => [...listeners.keys()].filter((channel) => channel.readyState === "open").length,

    /** What watchPage saw. */
    show(tiles, whole) {
      if (whole) latest.clear();
      for (const { place, message } of tiles) latest.set(place, message);
      for (const [channel, { lacks }] of listeners) {
        // Asked of the channel: a connection that is closed here tells it nothing.
        if (channel.readyState === "closed") listeners.delete(channel);
        for (const { place } of tiles) lacks.add(place);
        wait(channel);
      }
      next();
    },

    /** No page any more. */
    clear() {
      latest.clear();
      waiting.clear();
      for (const [channel, { lacks }] of listeners) {
        lacks.clear();
        if (channel.readyState === "open") channel.send(NO_PAGE);
      }
    },
  };
};

// ── A listener's side ───────────────────────────────────────────────────────

/**
 * Draw what arrives.
 * @param {RTCDataChannel} channel
 * @param {(page: HTMLCanvasElement | null) => void} onPage  a page to put on the
 *   screen, which goes on changing by itself; null when there is none any more
 * @param {(err: any) => void} onProblem
 */
export const showPages = (channel, onPage, onProblem) => {
  let page = null;

  const draw = async (data) => {
    if (data.byteLength <= HEADER_BYTES) {
      page = null;
      return onPage(null);
    }
    const [width, height, x, y] = new Uint16Array(data, 0, 4);
    const picture = await createImageBitmap(new Blob([new Uint8Array(data, HEADER_BYTES)]));
    if (page?.width !== width || page.height !== height) {
      page = Object.assign(document.createElement("canvas"), { width, height });
      onPage(page);
    }
    page.getContext("2d").drawImage(picture, x, y);
    picture.close();
  };

  // One after another: the same tile may come twice, and the last is the true one.
  let drawing = Promise.resolve();
  channel.binaryType = "arraybuffer";
  channel.addEventListener("message", ({ data }) => { drawing = drawing.then(() => draw(data)).catch(onProblem); });
};
