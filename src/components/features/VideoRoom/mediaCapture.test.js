import { expect, test } from "vitest";
import { openDevices, openMicrophone } from "./mediaCapture";

// A browser that has only these devices: a request naming any other fails whole.
const browser = (has, error = "NotFoundError") => ({
  getUserMedia: async (constraints) => {
    const asked = ["audio", "video"].filter((kind) => constraints[kind]);
    if (asked.some((kind) => !has.includes(kind))) throw Object.assign(new Error(), { name: error });
    return { kinds: asked };
  },
});

test("both, when both are there", async () => {
  expect(await openDevices(browser(["audio", "video"]))).toEqual({ stream: { kinds: ["audio", "video"] }, missing: null, error: null });
});

test("no camera: the person is still heard", async () => {
  expect(await openDevices(browser(["audio"]))).toEqual({ stream: { kinds: ["audio"] }, missing: "video", error: null });
});

test("no microphone: the person is still seen", async () => {
  expect(await openDevices(browser(["video"]))).toEqual({ stream: { kinds: ["video"] }, missing: "audio", error: null });
});

test("neither: the first failure is the one told", async () => {
  const { stream, error } = await openDevices(browser([], "NotAllowedError"));
  expect(stream).toBe(null);
  expect(error.name).toBe("NotAllowedError");
});

test("a listener's turn to speak asks for the microphone alone", async () => {
  const track = { kind: "audio" };
  let asked;
  const devices = { getUserMedia: async (constraints) => { asked = Object.keys(constraints); return { getAudioTracks: () => [track] }; } };
  expect(await openMicrophone(devices)).toBe(track);
  expect(asked).toEqual(["audio"]);
});
