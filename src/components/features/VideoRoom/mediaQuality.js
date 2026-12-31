// What is sent to one person in a mesh, and when to send less. (Through a media
// server LiveKit does this itself — sfuRoom.js.)
//
// In a mesh every browser uploads a copy of its video to each of the others, so
// the size of one copy has to fall as the room grows. And in a bad connection
// the voice comes first: a picture that stops is a nuisance, a sentence that
// breaks up is the end of the conversation. Browsers favour audio inside ONE
// connection, but the connections of a mesh compete with each other — so the
// video is cut here before it can crowd out anybody's voice.
//
// Rules only, no browser objects: peerMesh.js applies them.

export const AUDIO_ENCODING = { maxBitrate: 32_000, priority: "high", networkPriority: "high" };

export const LEVELS = { FULL: 0, LOW: 1, OFF: 2 };

// By how many people receive a copy; the camera gives 720p.
const CAMERA_STEPS = [
  { upTo: 1, maxBitrate: 1_500_000, scaleResolutionDownBy: 1, maxFramerate: 24 },
  { upTo: 3, maxBitrate: 600_000, scaleResolutionDownBy: 2, maxFramerate: 24 },
  { upTo: 5, maxBitrate: 300_000, scaleResolutionDownBy: 2, maxFramerate: 15 },
  { upTo: 9, maxBitrate: 150_000, scaleResolutionDownBy: 4, maxFramerate: 15 },
  { upTo: Infinity, maxBitrate: 80_000, scaleResolutionDownBy: 4, maxFramerate: 8 },
];

// A shared page is read, so it keeps its resolution and gives up frames.
const SCREEN_TOTAL_BITRATE = 3_000_000;
const SCREEN_MIN_BITRATE = 200_000;

/** The encoding of our video to one peer. */
export const videoEncoding = ({ peers, level = LEVELS.FULL, screen = false }) => {
  if (level === LEVELS.OFF) return { active: false };
  const low = level === LEVELS.LOW;
  if (screen) {
    const share = Math.max(SCREEN_MIN_BITRATE, Math.min(2_000_000, SCREEN_TOTAL_BITRATE / Math.max(1, peers)));
    return {
      active: true, priority: "low", scaleResolutionDownBy: 1,
      maxBitrate: Math.round(low ? Math.max(SCREEN_MIN_BITRATE, share / 3) : share),
      maxFramerate: low ? 3 : 10,
    };
  }
  const step = CAMERA_STEPS.find((s) => peers <= s.upTo);
  return {
    active: true, priority: "low",
    maxBitrate: low ? Math.max(60_000, Math.round(step.maxBitrate / 3)) : step.maxBitrate,
    scaleResolutionDownBy: low ? Math.min(4, step.scaleResolutionDownBy * 2) : step.scaleResolutionDownBy,
    maxFramerate: low ? Math.min(12, step.maxFramerate) : step.maxFramerate,
  };
};

// ── A lecture with no media server (PRD LIVE-9) ─────────────────────────────
//
// One person sends to everybody and nobody sends back, so the copies share the
// lecturer's line and nothing else. How much it carries is not known: a room
// starts at what an ordinary home line can, and the picture grows as long as
// the voice stays whole.

// By what one copy may weigh, bits a second.
const LECTURE_STEPS = [
  { from: 900_000, scaleResolutionDownBy: 1, maxFramerate: 24 },
  { from: 400_000, scaleResolutionDownBy: 2, maxFramerate: 24 },
  { from: 220_000, scaleResolutionDownBy: 2, maxFramerate: 15 },
  { from: 120_000, scaleResolutionDownBy: 3, maxFramerate: 15 },
  { from: 70_000, scaleResolutionDownBy: 4, maxFramerate: 10 },
  { from: 0, scaleResolutionDownBy: 4, maxFramerate: 6 },
];
const MAX_SHARE = 1_500_000;
const MIN_SHARE = 50_000;

/**
 * The encoding of a lecturer's camera to one listener. `total`: for all of them
 * together. A page they share is not video at all (sharedPage.js).
 */
export const lectureEncoding = ({ peers, total, level = LEVELS.FULL }) => {
  if (level === LEVELS.OFF) return { active: false };
  const share = Math.min(MAX_SHARE, total / Math.max(1, peers));
  const weight = Math.round(Math.max(MIN_SHARE, level === LEVELS.LOW ? share / 3 : share));
  const { scaleResolutionDownBy, maxFramerate } = LECTURE_STEPS.find((step) => weight >= step.from);
  return { active: true, priority: "low", maxBitrate: weight, scaleResolutionDownBy, maxFramerate };
};

const TOTAL_START = 4_000_000;
const TOTAL_MIN = 1_500_000;
const TOTAL_MAX = 10_000_000;
// More of the connections than this in trouble at once is the lecturer's line,
// or their computer. Fewer is somebody's own.
const CROWD = 0.2;
const CALM = 0.06;
const CALM_SAMPLES_TO_RISE = 5;

/**
 * What the lecturer's line is asked to carry in video, over all the connections
 * together. It falls as soon as many of them struggle at once and rises slowly
 * while they do not — more slowly each time a rise did not hold.
 */
export const createUploadBudget = () => {
  let total = TOTAL_START;
  let calm = 0;
  let toRise = CALM_SAMPLES_TO_RISE;
  let rose = false;
  return {
    total: () => total,
    /** @param {{ peers: number, struggling: number }} seen  over all the connections, once per look */
    sample({ peers, struggling }) {
      if (peers === 0) return total;
      if (struggling / peers > CROWD) {
        if (rose) toRise = Math.min(MAX_SAMPLES_TO_RISE, toRise * 2);
        rose = false;
        calm = 0;
        total = Math.max(TOTAL_MIN, Math.round(total * 0.7));
      } else if (struggling / peers > CALM) {
        calm = 0;
      } else {
        calm += 1;
        if (calm >= toRise && total < Math.min(TOTAL_MAX, peers * MAX_SHARE)) {
          total = Math.min(TOTAL_MAX, Math.round(total * 1.25));
          calm = 0;
          rose = true;
        }
      }
      return total;
    },
  };
};

/**
 * What a connection's getStats() says about it:
 *   loss           the worst share of our packets the other side reports lost, 0–1
 *   availableKbps  what the browser estimates it can send
 *   framesReceived of their video, so far
 *   strained       our own computer cannot encode what it is asked to
 * null for whatever is not known yet.
 */
export const readStats = (report) => {
  const sample = { loss: null, availableKbps: null, framesReceived: null, strained: false };
  report.forEach((stat) => {
    if (stat.type === "remote-inbound-rtp" && typeof stat.fractionLost === "number") {
      sample.loss = Math.max(sample.loss ?? 0, stat.fractionLost);
    } else if (stat.type === "candidate-pair" && stat.nominated && typeof stat.availableOutgoingBitrate === "number") {
      sample.availableKbps = stat.availableOutgoingBitrate / 1000;
    } else if (stat.type === "inbound-rtp" && stat.kind === "video" && typeof stat.framesReceived === "number") {
      sample.framesReceived = (sample.framesReceived ?? 0) + stat.framesReceived;
    } else if (stat.type === "outbound-rtp" && stat.qualityLimitationReason === "cpu") {
      sample.strained = true;
    }
  });
  return sample;
};

// What a voice takes of a connection, with the packets around it.
const VOICE_WEIGHT = 46_000;

/** Whether one connection of a lecture is not getting what it is meant to. */
export const isStruggling = ({ loss, availableKbps, strained }, { level, share }) =>
  strained || level !== LEVELS.FULL || (loss ?? 0) > BAD_LOSS ||
  (availableKbps !== null && availableKbps * 1000 < share + VOICE_WEIGHT);

/** How often the connections are looked at. The counts below are in samples. */
export const SAMPLE_MS = 1500;

const BAD_LOSS = 0.08;
const GOOD_LOSS = 0.03;
// The line has collapsed: what is left of it belongs to the voice.
const COLLAPSED_LOSS = 0.25;
const COLLAPSED_KBPS = 100;
const SAMPLES_TO_DROP = 2;
const SAMPLES_TO_RISE = 8;
const MAX_SAMPLES_TO_RISE = 64;

/**
 * The level of the video over one connection, sample by sample. Off at once
 * when the line collapses — measured, every second of video sent into a line
 * that cannot carry it is a second of broken speech. Slow to rise, and slower
 * each time a rise did not hold, or a line that can carry the voice but not the
 * picture would switch between the two for ever.
 */
export const createGovernor = () => {
  let level = LEVELS.FULL;
  let bad = 0;
  let good = 0;
  let toRise = SAMPLES_TO_RISE;
  let lastKbps = null;
  let rose = false;

  const fall = (to) => {
    level = to;
    bad = 0;
    good = 0;
    if (rose) toRise = Math.min(MAX_SAMPLES_TO_RISE, toRise * 2);
    rose = false;
  };

  return {
    level: () => level,
    /** Returns the level after this sample. */
    sample({ loss, availableKbps }) {
      // A low estimate alone is not a collapse: after one it stays low until
      // there is video to measure the line with, and the browser keeps the video
      // inside it meanwhile. It is one when it has just plunged, or when packets
      // are being lost as well.
      const low = availableKbps !== null && availableKbps < COLLAPSED_KBPS;
      const plunged = lastKbps !== null && lastKbps > 2 * availableKbps;
      if (availableKbps !== null) lastKbps = availableKbps;
      if ((low && (plunged || (loss ?? 0) > GOOD_LOSS)) || (loss ?? 0) > COLLAPSED_LOSS) {
        good = 0;
        if (level !== LEVELS.OFF) fall(LEVELS.OFF);
      } else if ((loss ?? 0) > BAD_LOSS) {
        good = 0;
        bad += 1;
        if (bad >= SAMPLES_TO_DROP && level !== LEVELS.OFF) fall(level + 1);
      } else if (loss !== null && loss <= GOOD_LOSS) {
        bad = 0;
        good += 1;
        if (good >= toRise && level !== LEVELS.FULL) {
          level -= 1;
          good = 0;
          rose = true;
        } else if (level === LEVELS.FULL && good >= MAX_SAMPLES_TO_RISE) {
          toRise = SAMPLES_TO_RISE; // it has held: what was is forgotten
          rose = false;
        }
      } else {
        bad = 0;
        good = 0;
      }
      return level;
    },
  };
};
