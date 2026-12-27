import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite boots in well under a second; the API server needs a few (it imports the
// AWS/OpenAI/Stripe/Bull clients before it listens, and `node --watch` re-does
// that on every save). Anything the browser sends inside that window gets
// ECONNREFUSED, and Vite's built-in proxy error handler answers a plain-text
// **500** — indistinguishable from the API genuinely throwing. That is why a
// first login used to fail two or three times: the request never reached
// Express, but the client had no way to tell and no reason to retry.
//
// 503 + the { message } shape the API itself uses says the right thing: the
// upstream is unavailable and the request was never processed, so replaying it
// is safe. axiosInstance retries exactly this.
const answerUnavailable = (proxy) => {
  proxy.on("error", (err, req, res) => {
    // A failed websocket upgrade hands back the raw socket, which has no
    // writeHead — there is no HTTP response to answer with. Vite's own handler,
    // which runs after this one, closes that socket; leave it to do so.
    if (typeof res?.writeHead !== "function") return;
    if (res.headersSent || res.writableEnded) return;
    res.writeHead(503, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: "API server unavailable", code: "API_UNAVAILABLE" }));
  });
};

// app-files.json, for the service worker (public/sw.js), which can read
// index.html but cannot see from it the files that are loaded later:
//   pages — what every page needs, kept so that each opens with no network;
//   all   — every file of this build, so one used once (the PDF reader) is not
//           thrown away as belonging to an older build.
const appFiles = () => ({
  name: "app-files",
  apply: "build",
  generateBundle(_options, bundle) {
    const chunks = Object.values(bundle).filter((file) => file.type === "chunk");
    const needed = new Set();
    const need = (fileName) => {
      if (needed.has(fileName)) return;
      needed.add(fileName);
      bundle[fileName].viteMetadata?.importedCss.forEach((css) => needed.add(css));
      bundle[fileName].imports.filter((name) => bundle[name]).forEach(need);
    };
    // The pages are what the entry loads on demand from components/pages/.
    // By what a file holds, not its name: small ones are merged (see build below).
    const isPage = (name) => Object.keys(bundle[name]?.modules ?? {}).some((id) => id.includes("/components/pages/"));
    for (const entry of chunks.filter((chunk) => chunk.isEntry)) {
      need(entry.fileName);
      entry.dynamicImports.filter(isPage).forEach(need);
    }
    const url = (name) => `/${name}`;
    this.emitFile({
      type: "asset",
      fileName: "app-files.json",
      source: JSON.stringify({
        pages: [...needed].map(url),
        all: Object.keys(bundle).filter((name) => name.startsWith("assets/")).map(url),
      }),
    });
  },
});

export default defineConfig({
  // The React Compiler (React 19) memoises components and hooks at build time,
  // so a re-render skips what did not change without a hand-written useMemo /
  // useCallback / memo. It runs in dev, build and Vitest alike, so the tests
  // exercise the compiled code. A component that breaks the Rules of React is
  // left uncompiled by the compiler itself; one that misbehaves when compiled
  // opts out with a "use no memo" directive and a comment saying why — chiefly
  // one that renders i18next text outside useTranslation's t, which compiled
  // would stay in the old language (../CLAUDE.md, Conventions).
  plugins: [react({ babel: { plugins: ["babel-plugin-react-compiler"] } }), appFiles()],
  // Files under 20KB are merged into their neighbours. Splitting by page left the
  // archive in 32 files, most of them under 1KB, each a request of its own before
  // the page could draw; merged it is 7, for the same number of bytes in all
  // (measured 2026-12-27).
  //
  // The interface languages but Hebrew are one file each, named here so that the
  // merging leaves them out: their small files would otherwise join the entry, and
  // every visitor would download all five (check:chunks fails on that).
  build: {
    rollupOptions: {
      output: {
        experimentalMinChunkSize: 20_000,
        manualChunks: (id) => {
          const language = id.match(/\/src\/locales\/(yi|en|fr|es)\//)?.[1];
          return language && `language-${language}`;
        },
      },
    },
  },
  // Vitest resolves the app's extensionless imports the same way the dev server
  // does, which plain node cannot.
  //
  // "node" stays the DEFAULT environment, because most of these tests exercise
  // logic and jsdom costs a second of startup for a DOM they never touch. The
  // files that render components opt in individually with a
  // `// @vitest-environment jsdom` docblock on their first line — so the cost
  // lands only where it buys something.
  test: {
    include: ["src/**/*.test.{js,jsx}"],
    environment: "node",
    setupFiles: ["./vitest.setup.js"],
    // Vitest's default is 5 seconds, which the form tests run right up against.
    // They are slow for a real reason — userEvent types a password one
    // character at a time, each one a full React render in jsdom — so on a
    // machine running several jsdom files at once they crossed it, and the
    // suite started failing a different two or three tests on every run.
    //
    // Raised rather than made faster: those tests type into the form because
    // that is what a user does, and the alternative is fireEvent, which sets a
    // value without the events a controlled input actually receives. This is
    // still a hang detector — nothing here should take fifteen seconds — it is
    // just no longer a load detector as well.
    testTimeout: 15000,
    // Mirrors LOG_LEVEL=error in the server's test/setup.js, and for the same
    // reason: several of these tests drive failure paths on purpose (every
    // retry, every 401), and at the dev default of "debug" the real assertion
    // output is buried under the tracing they produce.
    env: { VITE_LOG_LEVEL: "error" },
  },
  server: {
    port: 5173,
    allowedHosts: true,
    proxy: {
      "/api": { target: "http://localhost:3001", changeOrigin: true, configure: answerUnavailable },
      "/socket.io": { target: "http://localhost:3001", ws: true, configure: answerUnavailable },
    },
  },
});
