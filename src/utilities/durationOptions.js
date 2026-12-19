import { mediaTypes } from "./constant";
import i18n from "../i18n/i18n";

// The archive's length filter: four ranges, chosen one at a time, or a range
// typed by hand (the owner, 2026-12-19; see customDuration below).
//
// Each range is sent as `minDuration` / `maxDuration` in seconds — the server's
// lib/validate.js durationRangeFilter, min inclusive and max exclusive — so the
// four meet without overlapping: a lesson of exactly fifteen minutes is in the
// second range and not in both.
//
// Asking for a length means asking for something to listen to or watch, so
// the server leaves documents out while one is chosen, and recordings whose
// length is not known. With only "קריאה" chosen there is nothing a length could
// apply to, so the field is not offered at all (see lengthApplies).
//
// The `value` is what the address carries (`len=short`), and it is this file's
// own name rather than the seconds: a shared link outlives a decision to move
// a boundary, and should keep meaning "short".

const MINUTE = 60;

// Labelled in minutes, as numbers: a range is read at a glance as "0–15",
// where words ("a quarter to half an hour") had to be read one by one. The en
// dash is the range mark. `label` is a getter, so it is worded in whatever
// language is current when the menu renders.
const option = (value, bounds) => ({ value, ...bounds, get label() { return i18n.t(`format:duration.${value}`); } });

export const DURATION_OPTIONS = [
  option("short", { max: 15 * MINUTE }),
  option("medium", { min: 15 * MINUTE, max: 30 * MINUTE }),
  option("long", { min: 30 * MINUTE, max: 60 * MINUTE }),
  option("xlong", { min: 60 * MINUTE }),
];

const BY_VALUE = new Map(DURATION_OPTIONS.map((option) => [option.value, option]));

// ── A range typed by hand ───────────────────────────────────────────────────
//
// Whole minutes, "from-to", either end open: `len=15-80`, `len=90-`, `len=-20`.
// Minutes and not seconds because that is what was typed and what a card says,
// and because a shared link is read by people.

/** The longest length the fields hold: 23:59. */
export const MAX_CUSTOM_MINUTES = 24 * 60 - 1;

const CUSTOM = /^(\d{0,5})-(\d{0,5})$/;

/** Any number of minutes brought into what the fields can hold. */
export const clampMinutes = (minutes) =>
  Math.min(MAX_CUSTOM_MINUTES, Math.max(0, Math.trunc(Number(minutes)) || 0));

/** A range the wrong way round, which would match nothing. 0 is an open end. */
export const durationReversed = (from, to) => Boolean(from && to && from > to);

/** The value for a range of minutes, 0 being an open end. "" when it asks nothing. */
export const customDuration = (from, to) => {
  const [low, high] = [clampMinutes(from), clampMinutes(to)];
  if ((!low && !high) || durationReversed(low, high)) return "";
  return `${low || ""}-${high || ""}`;
};

/** `{ from, to }` in minutes when the value is a range typed by hand, else null. */
export const customBounds = (value) => {
  const match = CUSTOM.exec(value || "");
  return match && { from: clampMinutes(match[1]), to: clampMinutes(match[2]) };
};

/** Where the hand-typed fields start from: the range already chosen, whichever kind. */
export const boundsInMinutes = (value) => {
  const option = BY_VALUE.get(value);
  if (option) return { from: (option.min ?? 0) / MINUTE, to: (option.max ?? 0) / MINUTE };
  return customBounds(value) ?? { from: 0, to: 0 };
};

/** A range from outside — an address — reduced to one the field can show, or "". */
export const readDuration = (value) => {
  if (BY_VALUE.has(value)) return value;
  const custom = customBounds(value);
  return custom ? customDuration(custom.from, custom.to) : "";
};

/**
 * The request parameters for a chosen range: `{ minDuration?, maxDuration? }`,
 * or nothing at all when no range is chosen.
 *
 * A hand-typed range includes both its ends AS A CARD SAYS THEM: a card rounds
 * to the minute (lengthLabel), so "up to 20" takes every recording labelled
 * "20 min", and "20 to 20" is exactly those. Nothing under a minute is "from 1".
 */
export const durationParams = (value) => {
  const custom = customBounds(value);
  if (custom) {
    return {
      ...(custom.from > 0 && { minDuration: Math.max(MINUTE, custom.from * MINUTE - MINUTE / 2) }),
      ...(custom.to > 0 && { maxDuration: custom.to * MINUTE + MINUTE / 2 }),
    };
  }
  const option = BY_VALUE.get(value);
  if (!option) return {};
  return {
    ...(option.min !== undefined && { minDuration: option.min }),
    ...(option.max !== undefined && { maxDuration: option.max }),
  };
};

/** Whether a length means anything for the chosen types: not for reading alone. */
export const lengthApplies = (selectedTypes = []) =>
  !(selectedTypes.length === 1 && selectedTypes[0] === mediaTypes.text);

/**
 * A recording's length as a card says it: "42 דק׳", "1 שע׳ 58 דק׳", or seconds
 * for a clip under a minute. Null when there is nothing to say — a document, or
 * a length that was never measured — so the card simply shows no chip.
 */
export const lengthLabel = (seconds) => {
  const total = Number(seconds);
  if (!Number.isFinite(total) || total <= 0) return null;
  if (total < MINUTE) return i18n.t("format:duration.seconds", { n: Math.round(total) });
  const minutes = Math.round(total / MINUTE);
  if (minutes < 60) return i18n.t("format:duration.minutes", { n: minutes });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0
    ? i18n.t("format:duration.hours", { h: hours })
    : i18n.t("format:duration.hoursMinutes", { h: hours, m: rest });
};

/**
 * A range of minutes in words, 0 being an open end: "15 דק׳ – 1 שע׳ 20 דק׳",
 * "מ־1 שע׳ ומעלה", "עד 20 דק׳". "" when both ends are open.
 */
export const durationRangeLabel = (from, to) => {
  const [low, high] = [lengthLabel(from * MINUTE), lengthLabel(to * MINUTE)];
  if (low && high) return from === to ? low : i18n.t("format:duration.between", { from: low, to: high });
  if (low) return i18n.t("format:duration.from", { from: low });
  return high ? i18n.t("format:duration.upTo", { to: high }) : "";
};
