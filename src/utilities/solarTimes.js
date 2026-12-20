// When the sun crosses a given angle, at a place, on a day — the astronomy
// under the calendar page's zmanim (zmanim.js). NOAA's solar equations
// (gml.noaa.gov/grad/solcalc, after Meeus), good to a few seconds at Israel's
// latitudes.
//
// Written here rather than taken from a package: the known Jewish-calendar
// libraries are GPL, which a site served to the public cannot simply bundle.
//
// Answers are instants (ms since the epoch), so no time zone enters here;
// formatting them in Israel's clock is zmanim.js's business. The place is taken
// at sea level — hills on the horizon are not modelled.

import { parseIso } from "./calendar";

const MINUTE = 60_000;
const DAY = 86_400_000;
const rad = (deg) => (deg * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

// The sun's centre is 50′ below the horizon when its edge appears or vanishes:
// 34′ of refraction and 16′ of its own radius.
export const HORIZON = 50 / 60;

// { declination (radians), equationOfTime (minutes) } at an instant.
const sunAt = (ms) => {
  const t = (ms / DAY + 2440587.5 - 2451545) / 36525; // Julian centuries since J2000
  const meanLong = rad((280.46646 + t * (36000.76983 + t * 0.0003032)) % 360);
  const anomaly = rad(357.52911 + t * (35999.05029 - 0.0001537 * t));
  const eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const centre =
    Math.sin(anomaly) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * anomaly) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * anomaly) * 0.000289;
  const node = rad(125.04 - 1934.136 * t);
  const apparentLong = meanLong + rad(centre - 0.00569 - 0.00478 * Math.sin(node));
  const meanObliquity = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const obliquity = rad(meanObliquity + 0.00256 * Math.cos(node));
  const y = Math.tan(obliquity / 2) ** 2;
  return {
    declination: Math.asin(Math.sin(obliquity) * Math.sin(apparentLong)),
    equationOfTime: 4 * deg(
      y * Math.sin(2 * meanLong) -
      2 * eccentricity * Math.sin(anomaly) +
      4 * eccentricity * y * Math.sin(anomaly) * Math.cos(2 * meanLong) -
      0.5 * y * y * Math.sin(4 * meanLong) -
      1.25 * eccentricity * eccentricity * Math.sin(2 * anomaly)
    ),
  };
};

// The instant on the day `iso` ("YYYY-MM-DD") when the sun is `depression`
// degrees below the horizon: before noon when `rising`, after it otherwise.
// `null` where it never gets that low (a northern summer), never NaN.
export const sunCrossing = (iso, { lat, lng }, depression, rising) => {
  const { year, month, day } = parseIso(iso);
  const midnight = Date.UTC(year, month - 1, day);
  const phi = rad(lat);
  const zenith = Math.cos(rad(90 + depression));
  // The sun moves while the answer is being found, so it is looked up again at
  // each answer; the third changes nothing above a fraction of a second.
  let at = midnight + (720 - 4 * lng) * MINUTE;
  for (let i = 0; i < 4; i += 1) {
    const { declination, equationOfTime } = sunAt(at);
    const cosHour = (zenith - Math.sin(phi) * Math.sin(declination)) / (Math.cos(phi) * Math.cos(declination));
    if (Math.abs(cosHour) > 1) return null;
    const hourAngle = deg(Math.acos(cosHour)) * (rising ? -1 : 1);
    at = midnight + (720 - 4 * lng - equationOfTime + 4 * hourAngle) * MINUTE;
  }
  return at;
};
