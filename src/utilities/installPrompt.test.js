// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { canPromptInstall, promptInstall, isIos } from "./installPrompt";

// Installing the app (PRD MOB-1): the browser's event is caught whenever it
// comes, kept, and used once.

describe("the install event", () => {
  it("is kept when the browser fires it, and opens the dialog once", async () => {
    expect(canPromptInstall()).toBe(false);

    const event = new Event("beforeinstallprompt", { cancelable: true });
    event.prompt = vi.fn().mockResolvedValue(undefined);
    event.userChoice = Promise.resolve({ outcome: "accepted" });
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(canPromptInstall()).toBe(true);

    expect(await promptInstall()).toBe("accepted");
    expect(event.prompt).toHaveBeenCalledTimes(1);
    // The event can be used once; after that there is nothing to offer.
    expect(canPromptInstall()).toBe(false);
    expect(await promptInstall()).toBe("unavailable");
  });

  it("is dropped once the app is installed", () => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    window.dispatchEvent(event);
    expect(canPromptInstall()).toBe(true);
    window.dispatchEvent(new Event("appinstalled"));
    expect(canPromptInstall()).toBe(false);
  });
});

// Once the app is installed the event never comes again; a browser with
// navigator.install still has a dialog to open — to open the app.
describe("with no event, navigator.install", () => {
  afterEach(() => { delete navigator.install; vi.restoreAllMocks(); });
  const abort = () => Object.assign(new Error("aborted"), { name: "AbortError" });

  it("opens the dialog, every time it is pressed", async () => {
    navigator.install = vi.fn().mockResolvedValue({});
    expect(await promptInstall()).toBe("accepted");
    expect(await promptInstall()).toBe("accepted");
    expect(navigator.install).toHaveBeenCalledTimes(2);
    // No arguments: this page's own app.
    expect(navigator.install).toHaveBeenCalledWith();
  });

  it("closed by the reader is a dismissal; refused at once, or for the manifest, is no dialog at all", async () => {
    const clock = vi.spyOn(performance, "now");
    navigator.install = vi.fn().mockRejectedValue(abort());
    clock.mockReturnValueOnce(0).mockReturnValueOnce(2000);
    expect(await promptInstall()).toBe("dismissed");
    clock.mockReturnValueOnce(0).mockReturnValueOnce(5);
    expect(await promptInstall()).toBe("unavailable");
    navigator.install = vi.fn().mockRejectedValue(Object.assign(new Error("manifest"), { name: "DataError" }));
    expect(await promptInstall()).toBe("unavailable");
  });

  it("finds the app by the manifest's id", async () => {
    const { readFileSync } = await import("node:fs");
    expect(JSON.parse(readFileSync("public/manifest.webmanifest", "utf8")).id).toBe("/");
  });
});

describe("iOS", () => {
  it("is an iPhone or an iPad — including an iPad that calls itself a Mac", () => {
    expect(isIos({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)" })).toBe(true);
    expect(isIos({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 5 })).toBe(true);
    expect(isIos({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 0 })).toBe(false);
    expect(isIos({ userAgent: "Mozilla/5.0 (Linux; Android 14)" })).toBe(false);
  });
});
