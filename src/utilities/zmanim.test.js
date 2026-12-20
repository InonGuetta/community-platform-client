import { test, expect } from "vitest";
import { boundariesOn, CITIES, cityById, DAWN_METHODS, formatZman, israelToday, methodById, shabbatOf, zmanimFor } from "./zmanim";
import { addDays } from "./hebrewCalendar";
import { sunCrossing } from "./solarTimes";

// Held to @hebcal/core 6.17's answers for the same place (it is GPL, so only
// the numbers are here). Over 2026–2027 in Jerusalem, Haifa and Eilat the two
// agreed to the second — by both methods of reckoning dawn, the seasonal
// minutes worked out from its sunrise and sunset.

const jerusalem = cityById("jerusalem");
const seconds = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const secondsOfDay = (clock) => clock.split(":").reduce((sum, n) => sum * 60 + Number(n), 0);

const REFERENCE = {
  "2026-12-20": {
    same: { sunrise: "06:34:24", shemaGra: "09:05:32", chatzot: "11:36:40", sunset: "16:38:55", tzeit: "17:11:27", rabbenuTam: "17:50:55", chatzotLayla: "23:36:55" },
    degrees: { alot90: "04:58:35", alot72: "05:16:32", shemaMga: "08:26:35", tefilaMga: "09:29:57" },
    zmaniyot: { alot90: "05:18:50", alot72: "05:33:56", shemaMga: "08:35:18", tefilaMga: "09:35:45" },
  },
  // Summer time, and a midnight that falls on the next civil day.
  "2026-06-21": {
    same: { sunrise: "05:34:08", shemaGra: "09:07:32", chatzot: "12:40:56", sunset: "19:47:45", tzeit: "20:22:00", rabbenuTam: "20:59:45", chatzotLayla: "00:41:03" },
    degrees: { alot90: "03:42:37", alot72: "04:06:26", shemaMga: "08:23:41", tefilaMga: "09:49:26" },
    zmaniyot: { alot90: "03:47:25", alot72: "04:08:46", shemaMga: "08:24:51", tefilaMga: "09:50:13" },
  },
};

test("the day's times, winter and summer, by each method", () => {
  for (const [iso, { same, ...byMethod }] of Object.entries(REFERENCE)) {
    for (const method of DAWN_METHODS) {
      const mine = Object.fromEntries(zmanimFor(iso, jerusalem, method).map((z) => [z.id, seconds.format(z.at)]));
      for (const [id, clock] of Object.entries({ ...same, ...byMethod[method] })) {
        expect(Math.abs(secondsOfDay(mine[id]) - secondsOfDay(clock)), `${iso} ${method} ${id} ${mine[id]}`).toBeLessThanOrEqual(2);
      }
    }
  }
});

test("degrees unless the seasonal minutes are chosen", () => {
  expect(DAWN_METHODS[0]).toBe("degrees");
  expect(methodById("zmaniyot")).toBe("zmaniyot");
  expect([methodById(null), methodById("fixed")]).toEqual(["degrees", "degrees"]);
  expect(zmanimFor("2026-12-20", jerusalem)).toEqual(zmanimFor("2026-12-20", jerusalem, "degrees"));
});

// 10 Tevet 5787. 72 seasonal minutes are a tenth of a 603-minute day, an hour
// and three minutes, not the 72 clock minutes (05:24 in Tel Aviv).
test("10 Tevet 5787 by seasonal minutes", () => {
  const at = (city, id) => formatZman(zmanimFor("2026-12-20", cityById(city), "zmaniyot").find((z) => z.id === id).at);
  expect([at("telAviv", "alot72"), at("bneiBrak", "alot72"), at("jerusalem", "alot72")]).toEqual(["05:36", "05:36", "05:33"]);
  expect([at("telAviv", "alot90"), at("jerusalem", "alot90")]).toEqual(["05:21", "05:18"]);
});

test("the method moves dawn and the Magen Avraham, and nothing else", () => {
  const byDegrees = zmanimFor("2026-12-20", jerusalem, "degrees");
  const bySeasons = zmanimFor("2026-12-20", jerusalem, "zmaniyot");
  const moved = byDegrees.filter((z, i) => z.at !== bySeasons[i].at).map((z) => z.id);
  expect(moved).toEqual(["alot90", "alot72", "shemaMga", "tefilaMga"]);
});

test("every city's times run in order, all year, by each method", () => {
  for (const method of DAWN_METHODS) {
    for (const city of CITIES) {
      for (let iso = "2026-01-01"; iso < "2027-01-01"; iso = addDays(iso, 17)) {
        const at = zmanimFor(iso, city, method).map((z) => z.at);
        expect(at.every(Number.isFinite), `${method} ${city.id} ${iso}`).toBe(true);
        expect(at, `${method} ${city.id} ${iso}`).toEqual([...at].sort((a, b) => a - b));
      }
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

const shown = (iso, city = jerusalem, method = undefined) => boundariesOn(iso, city, method).map((b) => `${b.id} ${formatZman(b.at, b.roundUp)}`);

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
  // The 90 minutes' dawn, by the chosen method.
  expect(shown("2026-12-20")).toEqual(["fastBegins 04:58", "fastEnds 17:12"]);
  expect(shown("2026-12-20", jerusalem, "zmaniyot")).toEqual(["fastBegins 05:18", "fastEnds 17:12"]);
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
