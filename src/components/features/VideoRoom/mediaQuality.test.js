import { describe, expect, test } from "vitest";
import {
  LEVELS, createGovernor, createUploadBudget, isStruggling, lectureEncoding, readStats, videoEncoding,
} from "./mediaQuality";

const good = { loss: 0, availableKbps: 2000 };
const feed = (governor, sample, times) => {
  let level;
  for (let i = 0; i < times; i++) level = governor.sample(sample);
  return level;
};

describe("what one copy of our video weighs", () => {
  test("the whole upload stays within a home line, however many people there are", () => {
    for (let peers = 1; peers <= 20; peers++) {
      expect(peers * videoEncoding({ peers }).maxBitrate).toBeLessThanOrEqual(1_900_000);
    }
  });

  test("a shared page keeps its resolution", () => {
    for (const level of [LEVELS.FULL, LEVELS.LOW]) {
      expect(videoEncoding({ peers: 6, level, screen: true }).scaleResolutionDownBy).toBe(1);
    }
  });

  test("off is off, for a camera and a screen", () => {
    expect(videoEncoding({ peers: 1, level: LEVELS.OFF })).toEqual({ active: false });
    expect(videoEncoding({ peers: 1, level: LEVELS.OFF, screen: true })).toEqual({ active: false });
  });
});

describe("one lecturer sending to everybody (PRD LIVE-9)", () => {
  test("everyone's copy is a share of the line, and never less than a picture", () => {
    expect(lectureEncoding({ peers: 1, total: 4_000_000 })).toMatchObject({ maxBitrate: 1_500_000, scaleResolutionDownBy: 1 });
    expect(lectureEncoding({ peers: 50, total: 4_000_000 }).maxBitrate).toBe(80_000);
    expect(lectureEncoding({ peers: 50, total: 1_500_000 }).maxBitrate).toBe(50_000);
    const low = lectureEncoding({ peers: 10, total: 4_000_000, level: LEVELS.LOW });
    expect(low.maxBitrate).toBeLessThan(lectureEncoding({ peers: 10, total: 4_000_000 }).maxBitrate);
    expect(lectureEncoding({ peers: 50, total: 4_000_000, level: LEVELS.OFF })).toEqual({ active: false });
  });

  test("a line that carries it is asked for more, and one that does not for less", () => {
    const budget = createUploadBudget();
    const start = budget.total();
    for (let i = 0; i < 5; i++) budget.sample({ peers: 50, struggling: 0 });
    expect(budget.total()).toBeGreaterThan(start);
    budget.sample({ peers: 50, struggling: 25 });
    expect(budget.total()).toBeLessThan(start);
  });

  test("one listener's bad line is not the lecturer's", () => {
    const budget = createUploadBudget();
    const start = budget.total();
    for (let i = 0; i < 50; i++) budget.sample({ peers: 50, struggling: 5 });
    expect(budget.total()).toBe(start);
  });

  test("a rise that did not hold makes the next one wait longer", () => {
    const budget = createUploadBudget();
    const calm = (times) => { for (let i = 0; i < times; i++) budget.sample({ peers: 50, struggling: 0 }); };
    calm(5);
    budget.sample({ peers: 50, struggling: 50 });
    const fallen = budget.total();
    calm(9);
    expect(budget.total()).toBe(fallen);
    calm(1);
    expect(budget.total()).toBeGreaterThan(fallen);
  });

  test("a connection struggles when it loses, cannot carry its share, or the computer cannot keep up", () => {
    const fine = { loss: 0.01, availableKbps: 300, strained: false };
    const ask = { level: LEVELS.FULL, share: 80_000 };
    expect(isStruggling(fine, ask)).toBe(false);
    expect(isStruggling({ ...fine, availableKbps: null }, ask)).toBe(false);
    expect(isStruggling({ ...fine, loss: 0.1 }, ask)).toBe(true);
    expect(isStruggling({ ...fine, availableKbps: 90 }, ask)).toBe(true);
    expect(isStruggling({ ...fine, strained: true }, ask)).toBe(true);
    expect(isStruggling(fine, { ...ask, level: LEVELS.LOW })).toBe(true);
  });
});

describe("when the video gives way to the voice", () => {
  test("a line that plunges stops it at once", () => {
    const governor = createGovernor();
    governor.sample(good);
    expect(governor.sample({ loss: 0, availableKbps: 75 })).toBe(LEVELS.OFF);
  });

  test("heavy loss stops it at once, moderate loss lowers it after two samples", () => {
    expect(createGovernor().sample({ loss: 0.4, availableKbps: null })).toBe(LEVELS.OFF);
    const governor = createGovernor();
    expect(governor.sample({ loss: 0.12, availableKbps: 800 })).toBe(LEVELS.FULL);
    expect(governor.sample({ loss: 0.12, availableKbps: 800 })).toBe(LEVELS.LOW);
  });

  test("it comes back a step at a time, once the line has been clean for a while", () => {
    const governor = createGovernor();
    governor.sample({ loss: 0.4, availableKbps: null });
    expect(feed(governor, good, 7)).toBe(LEVELS.OFF);
    expect(governor.sample(good)).toBe(LEVELS.LOW);
    expect(feed(governor, good, 8)).toBe(LEVELS.FULL);
  });

  // The estimate cannot rise while nothing is sent to measure the line with.
  test("an estimate still low after a collapse does not keep it off", () => {
    const governor = createGovernor();
    governor.sample(good);
    governor.sample({ loss: 0, availableKbps: 75 });
    expect(feed(governor, { loss: 0, availableKbps: 75 }, 8)).toBe(LEVELS.LOW);
    expect(governor.sample({ loss: 0, availableKbps: 75 })).toBe(LEVELS.LOW);
  });

  test("a rise that did not hold makes the next one wait longer", () => {
    const governor = createGovernor();
    const collapse = { loss: 0.4, availableKbps: null };
    governor.sample(collapse);
    feed(governor, good, 8);
    governor.sample(collapse);
    expect(feed(governor, good, 15)).toBe(LEVELS.OFF);
    expect(governor.sample(good)).toBe(LEVELS.LOW);
  });

  test("nothing known yet changes nothing", () => {
    expect(feed(createGovernor(), { loss: null, availableKbps: null }, 50)).toBe(LEVELS.FULL);
  });
});

test("readStats takes the worst loss, the nominated path and the video's frames", () => {
  const report = new Map([
    ["a", { type: "remote-inbound-rtp", fractionLost: 0.02 }],
    ["b", { type: "remote-inbound-rtp", fractionLost: 0.1 }],
    ["c", { type: "candidate-pair", nominated: false, availableOutgoingBitrate: 9e9 }],
    ["d", { type: "candidate-pair", nominated: true, availableOutgoingBitrate: 500_000 }],
    ["e", { type: "inbound-rtp", kind: "video", framesReceived: 12 }],
    ["f", { type: "inbound-rtp", kind: "audio" }],
    ["g", { type: "outbound-rtp", kind: "video", qualityLimitationReason: "cpu" }],
  ]);
  expect(readStats(report)).toEqual({ loss: 0.1, availableKbps: 500, framesReceived: 12, strained: true });
  expect(readStats(new Map())).toEqual({ loss: null, availableKbps: null, framesReceived: null, strained: false });
});
