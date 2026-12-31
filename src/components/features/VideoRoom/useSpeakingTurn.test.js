// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useSpeakingTurn } from "./useSpeakingTurn";

// A listener's turn to speak (PRD LIVE-9). What must never happen: a microphone
// open that its owner did not open, or open after they were done.

let devices;
beforeEach(() => {
  devices = { getUserMedia: vi.fn() };
  Object.defineProperty(navigator, "mediaDevices", { value: devices, configurable: true });
});
afterEach(() => { delete navigator.mediaDevices; });

const microphone = () => ({ kind: "audio", stop: vi.fn(), addEventListener: vi.fn() });
const allow = (track) => devices.getUserMedia.mockResolvedValue({ getAudioTracks: () => [track] });
const refuse = (name) => devices.getUserMedia.mockRejectedValue(Object.assign(new Error(), { name }));

const build = (place) => {
  const sent = new Set(); // the tracks of the stream that goes out
  const socket = { emit: vi.fn() };
  const given = {
    socketRef: { current: socket },
    localStreamRef: { current: { addTrack: (track) => sent.add(track), removeTrack: (track) => sent.delete(track) } },
    sendVoice: vi.fn(async () => {}),
    onMicrophone: vi.fn(),
    onProblem: vi.fn(),
  };
  const { result, rerender } = renderHook((props) => useSpeakingTurn({ ...given, ...props }), { initialProps: { place } });
  return {
    ...given, sent, turn: () => result.current, become: (next) => rerender({ place: next }),
    said: () => socket.emit.mock.calls.map(([event, { raised }]) => [event, raised]),
  };
};

describe("raising a hand", () => {
  it("asks for the microphone now, and lets it go before the server is told", async () => {
    const track = microphone();
    allow(track);
    const { turn, said, sent } = build("listener");
    await act(() => turn().raiseHand());
    expect(track.stop).toHaveBeenCalled();
    expect(sent.size).toBe(0);
    expect(said()).toEqual([["raise-hand", true]]);
  });

  it("is not raised when there is nothing to speak into, and says why", async () => {
    refuse("NotAllowedError");
    const { turn, said, onProblem } = build("listener");
    await act(() => turn().raiseHand());
    expect(said()).toEqual([]);
    expect(onProblem).toHaveBeenLastCalledWith(expect.stringContaining("נחסמה"));
  });
});

describe("given the floor", () => {
  it("opens nothing by itself", () => {
    const { become } = build("waiting");
    become("speaker");
    expect(devices.getUserMedia).not.toHaveBeenCalled();
  });

  it("sends the voice once its owner opens it, until the lecturer ends the turn", async () => {
    const track = microphone();
    allow(track);
    const { turn, become, sent, sendVoice, onMicrophone } = build("speaker");
    await act(() => turn().startSpeaking());
    expect([...sent]).toEqual([track]);
    expect(sendVoice).toHaveBeenLastCalledWith(track);
    expect(onMicrophone).toHaveBeenLastCalledWith(true);

    become("listener");
    expect(track.stop).toHaveBeenCalled();
    expect(sent.size).toBe(0);
    expect(sendVoice).toHaveBeenLastCalledWith(null);
    expect(onMicrophone).toHaveBeenLastCalledWith(false);
  });

  it("closes the microphone at once when they are done, whenever the server hears of it", async () => {
    const track = microphone();
    allow(track);
    const { turn, become, said } = build("speaker");
    await act(() => turn().startSpeaking());
    act(() => turn().lowerHand());
    expect(track.stop).toHaveBeenCalled();
    expect(turn().done).toBe(true); // not asked to open it again meanwhile
    expect(said()).toEqual([["raise-hand", false]]);
    become("listener");
    expect(turn().done).toBe(false);
  });

  it("does not open a microphone for a turn that ended while the browser was asking", async () => {
    const track = microphone();
    let answer;
    devices.getUserMedia.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    const { turn, become, sent, onMicrophone } = build("speaker");
    let speaking;
    act(() => { speaking = turn().startSpeaking(); });
    become("listener");
    await act(async () => { answer({ getAudioTracks: () => [track] }); await speaking; });
    expect(track.stop).toHaveBeenCalled();
    expect(sent.size).toBe(0);
    expect(onMicrophone).not.toHaveBeenCalledWith(true);
  });

  it("gives the floor back when the microphone cannot be opened", async () => {
    refuse("NotFoundError");
    const { turn, said, onProblem } = build("speaker");
    await act(() => turn().startSpeaking());
    expect(said()).toEqual([["raise-hand", false]]);
    expect(onProblem).toHaveBeenLastCalledWith("לא נמצא מיקרופון.");
  });
});
