import { describe, expect, test } from "vitest";
import { NO_STAGE, peopleToCall, placeOf, voicesToPassOn } from "./lecture";

// A lecture's rules (PRD LIVE-9), from what the server says of its stage.

describe("whom a browser calls, with no media server", () => {
  const hosts = ["host", "phone"];
  const people = ["a", "host", "b", "phone"];

  test("a listener calls nobody: one connection each, and the lecturer makes it", () => {
    expect(peopleToCall({ me: "a", hosts, people })).toEqual([]);
  });

  test("the lecturer calls everyone; of their two devices, only the first calls the other", () => {
    expect(peopleToCall({ me: "host", hosts, people })).toEqual(["a", "b", "phone"]);
    expect(peopleToCall({ me: "phone", hosts, people })).toEqual(["a", "b"]);
  });
});

test("where someone stands is the server's word", () => {
  const stage = { ...NO_STAGE, hosts: ["host"], speakers: [{ socketId: "s", by: "host" }], hands: ["w"] };
  expect(["host", "s", "w", "l"].map((id) => placeOf(stage, id))).toEqual(["host", "speaker", "waiting", "listener"]);
});

test("a lecturer's browser passes on the voices it gave the floor to, and no other's", () => {
  const speakers = [{ socketId: "s", by: "host" }, { socketId: "t", by: "phone" }];
  expect(voicesToPassOn({ ...NO_STAGE, speakers }, "host")).toEqual(["s"]);
});
