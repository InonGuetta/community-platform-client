import { test, expect } from "vitest";
import { boundariesOn, CITIES, cityById, formatZman, israelToday, shabbatOf, zmanimFor } from "./zmanim";
import { addDays } from "./hebrewCalendar";
import { sunCrossing } from "./solarTimes";

// Held to @hebcal/core 6.17's answers for the same place (it is GPL, so only
// the numbers are here). Over 2026–2027 in Jerusalem, Haifa and Eilat the two
// agreed to the second.

const jerusalem = cityById("jerusalem");
const seconds = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const secondsOfDay = (clock) => clock.split(":").reduce((sum, n) => sum * 60 + Number(n), 0);

const REFERENCE = {
  "2026-12-20": { alot90: "05:04:24", alot72: "05:22:24", sunrise: "06:34:24", shemaMga: "08:29:31", shemaGra: "09:05:32", chatzot: "11:36:40", sunset: "16:38:55", tzeit: "17:11:27", rabbenuTam: "17:50:55", chatzotLayla: "23:36:55" },
  // Summer time, and a midnight that falls on the next civil day.
  "2026-06-21": { alot90: "04:04:08", alot72: "04:22:08", sunrise: "05:34:08", shemaMga: "08:31:32", shemaGra: "09:07:32", chatzot: "12:40:56", sunset: "19:47:45", tzeit: "20:22:00", rabbenuTam: "20:59:45", chatzotLayla: "00:41:03" },
};

test("the day's times, winter and summer", () => {
  for (const [iso, times] of Object.entries(REFERENCE)) {
    const mine = Object.fromEntries(zmanimFor(iso, jerusalem).map((z) => [z.id, seconds.format(z.at)]));
    for (const [id, clock] of Object.entries(times)) {
      expect(Math.abs(secondsOfDay(mine[id]) - secondsOfDay(clock)), `${iso} ${id} ${mine[id]}`).toBeLessThanOrEqual(2);
    }
  }
});

test("every city's times run in order, all year", () => {
  for (const city of CITIES) {
    for (let iso = "2026-01-01"; iso < "2027-01-01"; iso = addDays(iso, 17)) {
      const at = zmanimFor(iso, city).map((z) => z.at);
      expect(at.every(Number.isFinite), `${city.id} ${iso}`).toBe(true);
      expect(at, `${city.id} ${iso}`).toEqual([...at].sort((a, b) => a - b));
    }
  }
});

test("a minute is rounded the careful way", () => {
  const at = Date.UTC(2026, 11, 25, 15, 21, 18);
  expect(formatZman(at)).toBe("17:21");
  expect(formatZman(at, true)).toBe("17:22");
  expect(formatZman(Date.UTC(2026, 11, 25, 22, 0, 0))).toBe("00:00");
});

test("a sun that never sinks that low is null, not NaN", () => {
  expect(sunCrossing("2026-06-21", { lat: 60, lng: 25 }, 16.1, true)).toBeNull();
});

test("Israel's day, not the machine's", () => {
  expect(israelToday(Date.UTC(2026, 11, 20, 21, 59))).toBe("2026-12-20");
  expect(israelToday(Date.UTC(2026, 11, 20, 22, 1))).toBe("2026-12-21");
});

const shown = (iso, city = jerusalem) => boundariesOn(iso, city).map((b) => `${b.id} ${formatZman(b.at, b.roundUp)}`);

test("Shabbat comes in by the city's custom and goes out twice", () => {
  expect(shown("2026-12-25")).toEqual(["candles 16:01"]);
  expect(shown("2026-12-26")).toEqual(["restEnds 17:22", "restEndsRabbenuTam 17:55"]);
  expect(shown("2026-12-23")).toEqual([]);
  const sunset = zmanimFor("2026-12-25", cityById("haifa")).find((z) => z.id === "sunset").at;
  expect(sunset - boundariesOn("2026-12-25", cityById("haifa"))[0].at).toBe(30 * 60_000);
});

test("yom tov after Shabbat is lit for only after nightfall", () => {
  // Rosh Hashanah 5787: Shabbat and Sunday.
  expect(shown("2026-09-11")).toEqual(["candles 18:10"]);
  expect(shown("2026-09-12")).toEqual(["candlesNight 19:26"]);
  expect(shown("2026-09-13")).toEqual(["restEnds 19:25", "restEndsRabbenuTam 20:00"]);
  // Shavuot 5787 is a Friday: for Shabbat the candles are lit before sunset.
  expect(boundariesOn("2027-06-11", jerusalem).map((b) => b.id)).toEqual(["candles"]);
});

test("fasts: from dawn, and Tisha B'Av from the evening before", () => {
  expect(shown("2026-12-20")).toEqual(["fastBegins 05:04", "fastEnds 17:12"]);
  // 9 Av 5785 was Shabbat, so the fast began as Shabbat went out.
  expect(boundariesOn("2025-08-02", jerusalem).map((b) => b.id)).toEqual(["fastBegins", "restEnds", "restEndsRabbenuTam"]);
  expect(boundariesOn("2025-08-03", jerusalem).map((b) => b.id)).toEqual(["fastEnds"]);
});

test("the week's Shabbat, and the whole stretch when a holiday touches it", () => {
  const week = shabbatOf("2026-12-20", jerusalem);
  expect([week.eve, week.shabbat, week.last]).toEqual(["2026-12-25", "2026-12-26", "2026-12-26"]);
  expect(formatZman(week.begins.at)).toBe("16:01");
  expect(shabbatOf("2026-12-26", jerusalem).shabbat).toBe("2026-12-26");

  const newYear = shabbatOf("2026-09-08", jerusalem);
  expect([newYear.eve, newYear.last]).toEqual(["2026-09-11", "2026-09-13"]);
  const shavuot = shabbatOf("2027-06-08", jerusalem);
  expect([shavuot.eve, shavuot.last]).toEqual(["2027-06-10", "2027-06-12"]);
  expect(shavuot.begins && shavuot.ends && shavuot.endsRabbenuTam).toBeTruthy();
});
