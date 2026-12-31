// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import VideoRoom from "./VideoRoom";
import { useVideoRoom } from "./useVideoRoom";
import { placeOf } from "./lecture";

// What each person sees in the room and what their buttons ask for. The
// signalling and the media behind it have tests of their own.
vi.mock("./useVideoRoom", () => ({ useVideoRoom: vi.fn() }));

const PEOPLE = [{ id: "a", name: "דוד" }, { id: "b", name: "יוסף" }, { id: "host", name: "הרב לוי" }, { id: "c", name: null }];
const HOST_TILE = { id: "host", label: "הרב לוי", stream: {}, connected: true };

const enter = ({ me = "a", lecture = true, stage: over, ...room } = {}) => {
  const isHost = me === "host";
  const stage = { hosts: ["host"], speakers: [], hands: [], full: false, ...over };
  const asked = { raiseHand: vi.fn(), lowerHand: vi.fn(), startSpeaking: vi.fn(), giveFloor: vi.fn() };
  useVideoRoom.mockReturnValue({
    streams: isHost ? [{ id: "local", label: "אני", stream: {} }] : [HOST_TILE],
    connected: true, micOn: true, cameraOn: true, hasMic: isHost, hasCamera: isHost, sharing: false,
    messages: [], sendMessage: vi.fn(), user: { id: 1 },
    recording: { active: false, consented: [], declined: [] }, recorderStatus: null, pendingParts: 0,
    mySocketId: me, stage, people: PEOPLE, place: placeOf(stage, me), listening: lecture && !isHost,
    turn: { opening: false, done: false, ...asked }, giveFloor: asked.giveFloor,
    ...room,
  });
  const show = () => <VideoRoom roomToken="t" isHost={isHost} lecture={lecture} onEnd={() => {}} />;
  const { rerender } = render(show());
  return { ...asked, again: () => rerender(show()) };
};

const button = (name) => screen.queryByRole("button", { name });
const press = (name, where = screen) => userEvent.setup().click(where.getByRole("button", { name }));

let play;
beforeEach(() => { play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(); });
afterEach(() => { vi.restoreAllMocks(); });

describe("listening to a lecture", () => {
  it("shows the lecturer alone, however many came, and nothing to send with", () => {
    enter();
    expect(screen.getByText("הרב לוי")).toBeInTheDocument();
    expect(screen.queryByText("יוסף")).toBeNull();
    expect(screen.getByText("4 משתתפים")).toBeInTheDocument();
    for (const name of ["השתקה", "אין מיקרופון זמין", "אין מצלמה זמינה", "שיתוף מסך"]) expect(button(name)).toBeNull();
  });

  it("says so while the lecturer has not come", () => {
    enter({ streams: [], stage: { hosts: [] } });
    expect(screen.getByText("ממתינים למרצה")).toBeInTheDocument();
  });

  it("says after a while that the lecturer cannot be reached, and not once they are", () => {
    vi.useFakeTimers();
    try {
      const { again } = enter({ streams: [] });
      expect(screen.getByText("מתחבר…")).toBeInTheDocument();
      expect(screen.queryByText(/לא הצלחנו להתחבר למרצה/)).toBeNull();
      act(() => { vi.advanceTimersByTime(21_000); });
      expect(screen.getByText(/לא הצלחנו להתחבר למרצה/)).toBeInTheDocument();
      useVideoRoom.mockReturnValue({ ...useVideoRoom.mock.results.at(-1).value, streams: [HOST_TILE] });
      again();
      expect(screen.queryByText(/לא הצלחנו להתחבר למרצה/)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("asks to speak with a raised hand, and can take it down", async () => {
    const { raiseHand } = enter();
    await press("הרמת יד");
    expect(raiseHand).toHaveBeenCalledTimes(1);
  });

  it("can take the hand down", async () => {
    const { lowerHand } = enter({ stage: { hands: ["a"] } });
    await press("הורדת היד");
    expect(lowerHand).toHaveBeenCalledTimes(1);
  });

  it("asks before opening a microphone when the floor is given", async () => {
    const { startSpeaking, lowerHand } = enter({ stage: { speakers: [{ socketId: "a", by: "host" }] } });
    const dialog = within(screen.getByRole("dialog", { name: "קיבלת רשות דיבור" }));
    await press("פתיחת המיקרופון", dialog);
    expect(startSpeaking).toHaveBeenCalledTimes(1);
    await press("לא עכשיו", dialog);
    expect(lowerHand).toHaveBeenCalledTimes(1);
  });

  it("can be muted while speaking, and says when they are done", async () => {
    const { lowerHand } = enter({ hasMic: true, stage: { speakers: [{ socketId: "a", by: "host" }] } });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button("השתקה")).toBeInTheDocument();
    await press("סיימתי לדבר");
    expect(lowerHand).toHaveBeenCalledTimes(1);
  });

  it("shows who is in the room, with nothing to decide about them", async () => {
    enter({ stage: { hands: ["b"] } });
    await press("משתתפים");
    expect(screen.getByText("יוסף")).toBeInTheDocument();
    expect(button("לתת רשות דיבור")).toBeNull();
  });
});

describe("giving a lecture", () => {
  it("shows the first raised hand by name, and how many wait behind it", async () => {
    const { giveFloor } = enter({ me: "host", stage: { hands: ["b", "a", "c"] } });
    const bar = within(screen.getByRole("alert"));
    expect(bar.getByText(/יד מורמת: יוסף/)).toHaveTextContent("ועוד 2");
    await press("לתת רשות דיבור", bar);
    await press("לא עכשיו", bar);
    expect(giveFloor.mock.calls).toEqual([["b", true], ["b", false]]);
  });

  it("does not offer the floor when it is full", () => {
    enter({ me: "host", stage: { hands: ["b"], full: true } });
    expect(button("לתת רשות דיבור")).toBeDisabled();
    expect(screen.getByText(/אין מקום לדובר נוסף/)).toBeInTheDocument();
  });

  it("hears whoever has the floor, and can end their turn", async () => {
    const voice = {};
    const { giveFloor } = enter({
      me: "host", stage: { speakers: [{ socketId: "b", by: "host" }] },
      streams: [{ id: "local", label: "אני", stream: {} }, { id: "b", stream: voice, connected: true }, { id: "c", stream: {}, connected: true }],
    });
    const floor = within(screen.getByRole("list", { name: "רשות דיבור" }));
    expect(floor.getByText("יוסף")).toBeInTheDocument();
    // Playing it is also what lets the browser pass it on (voiceRelay.js).
    expect([...document.querySelectorAll("audio")].map((element) => element.srcObject)).toEqual([voice]);
    await press("סיום רשות הדיבור", floor);
    expect(giveFloor).toHaveBeenCalledWith("b", false);
  });

  it("lists everyone, the raised hands first in the order they went up", async () => {
    const { giveFloor } = enter({ me: "host", stage: { hands: ["b", "a"] }, streams: [{ id: "c", reconnecting: true }] });
    await press("משתתפים");
    const rows = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual(["יוסףיד מורמת", "דודיד מורמת", "הרב לויאני · מרצה", "משתתףאין חיבור"]);
    await press("לתת רשות דיבור", within(rows[1]));
    await press("לא עכשיו", within(rows[0]));
    await press("לתת רשות דיבור", within(rows[3])); // also to someone who did not ask
    expect(giveFloor.mock.calls).toEqual([["a", true], ["b", false], ["c", true]]);
  });

  it("keeps the camera, the microphone and sharing", () => {
    enter({ me: "host" });
    for (const name of ["השתקה", "כיבוי מצלמה", "שיתוף מסך", "סיום מפגש"]) expect(button(name)).toBeInTheDocument();
    expect(button("הרמת יד")).toBeNull();
  });
});

describe("any other meeting", () => {
  it("is as it was: everyone has a tile, and nobody raises a hand", () => {
    enter({ lecture: false, hasMic: true, hasCamera: true, streams: [{ id: "local", label: "אני", stream: {} }, HOST_TILE, { id: "b", label: "יוסף", stream: {}, connected: true }] });
    for (const name of ["אני", "הרב לוי", "יוסף", "3 משתתפים"]) expect(screen.getByText(name)).toBeInTheDocument();
    for (const name of ["השתקה", "כיבוי מצלמה", "שיתוף מסך"]) expect(button(name)).toBeInTheDocument();
    for (const name of ["הרמת יד", "משתתפים"]) expect(button(name)).toBeNull();
  });
});

describe("the chat's badge", () => {
  it("counts what came while the chat was shut", async () => {
    Element.prototype.scrollIntoView ??= () => {}; // jsdom has none
    const said = (n) => Array.from({ length: n }, (_, id) => ({ id, text: `הודעה ${id}`, at: 0 }));
    const { again } = enter({ messages: said(2) });
    // Hidden, a badge keeps its last number.
    const badge = () => button("צ׳אט").querySelector(".MuiBadge-badge:not(.MuiBadge-invisible)")?.textContent ?? "none";
    const receive = (n) => { useVideoRoom.mockReturnValue({ ...useVideoRoom.mock.results.at(-1).value, messages: said(n) }); again(); };
    expect(badge()).toBe("2");
    await press("צ׳אט");
    receive(3);
    await press("משתתפים"); // takes the chat's place
    expect(badge()).toBe("none");
    receive(5);
    expect(badge()).toBe("2");
  });
});

describe("one tile", () => {
  it("draws a page that comes as pictures over the video, which goes on playing the voice", () => {
    const page = document.createElement("canvas");
    const { again } = enter({ streams: [{ ...HOST_TILE, page, videoOff: true }] });
    expect(screen.getByRole("img", { name: "הדף שהמרצה משתף" })).toContainElement(page);
    expect(document.querySelector("video").srcObject).toBe(HOST_TILE.stream);
    useVideoRoom.mockReturnValue({ ...useVideoRoom.mock.results.at(-1).value, streams: [{ ...HOST_TILE, page: null }] });
    again();
    expect(screen.queryByRole("img", { name: "הדף שהמרצה משתף" })).toBeNull();
  });

  it("says that the browser plays no sound yet, and one press anywhere is enough", async () => {
    play.mockRejectedValue(Object.assign(new Error(), { name: "NotAllowedError" }));
    enter();
    expect(await screen.findByRole("button", { name: "הפעלת הקול" })).toBeInTheDocument();
    play.mockResolvedValue();
    fireEvent.click(document.body);
    await waitFor(() => expect(button("הפעלת הקול")).toBeNull());
  });

  it("is loud after that press, where the media server's library had muted the picture to play it", async () => {
    play.mockRejectedValue(Object.assign(new Error(), { name: "NotAllowedError" }));
    const audioTrack = { attach: (element) => { element.muted = true; }, detach: () => {} };
    enter({ streams: [{ ...HOST_TILE, audioTrack }] });
    await screen.findByRole("button", { name: "הפעלת הקול" });
    expect(document.querySelector("video").muted).toBe(true);
    play.mockResolvedValue();
    fireEvent.click(document.body);
    await waitFor(() => expect(button("הפעלת הקול")).toBeNull());
    expect(document.querySelector("video").muted).toBe(false);
  });

  it("never plays our own voice back to us, pressed or not", async () => {
    play.mockRejectedValue(Object.assign(new Error(), { name: "NotAllowedError" }));
    enter({ me: "host" });
    await screen.findByRole("button", { name: "הפעלת הקול" });
    play.mockResolvedValue();
    fireEvent.click(document.body);
    await waitFor(() => expect(button("הפעלת הקול")).toBeNull());
    expect(document.querySelector("video").muted).toBe(true);
  });
});
