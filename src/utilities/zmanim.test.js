import { test, expect } from "vitest";
import { boundariesOn, candleMinutes, CITIES, cityById, DAWN_METHODS, formatZman, isAbroad, israelToday, methodById, shabbatOf, todayIn, wallTimes, zmanimFor } from "./zmanim";
import { addDays } from "./hebrewCalendar";
import { sunCrossing } from "./solarTimes";

// The astronomy of "degrees" is held to @hebcal/core 6.17's answers for the same
// place at sea level (it is GPL, so only the numbers are here): over 2026–2027
// in Jerusalem, Haifa and Eilat the two agreed to the second. Its rules are held
// to the luach it is named after (TUKACHINSKY, below): hebcal cannot tell a
// wrong rule from a right one.

const jerusalem = cityById("jerusalem");
const seconds = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const secondsOfDay = (clock) => clock.split(":").reduce((sum, n) => sum * 60 + Number(n), 0);

const REFERENCE = {
  "2026-12-20": { alot90: "04:58:35", alot72: "05:16:32", sunrise: "06:34:24", shemaGra: "09:05:32", chatzot: "11:36:40", sunset: "16:38:55", tzeit: "17:11:27", rabbenuTam: "17:50:55", chatzotLayla: "23:36:55" },
  // Summer time, and a midnight that falls on the next civil day.
  "2026-06-21": { alot90: "03:42:37", alot72: "04:06:26", sunrise: "05:34:08", shemaGra: "09:07:32", chatzot: "12:40:56", sunset: "19:47:45", tzeit: "20:22:00", rabbenuTam: "20:59:45", chatzotLayla: "00:41:03" },
};

test("degrees: the day's times at sea level, winter and summer", () => {
  const seaLevel = { ...jerusalem, height: 0 };
  for (const [iso, times] of Object.entries(REFERENCE)) {
    const mine = Object.fromEntries(zmanimFor(iso, seaLevel, "degrees").map((z) => [z.id, seconds.format(z.at)]));
    for (const [id, clock] of Object.entries(times)) {
      expect(Math.abs(secondsOfDay(mine[id]) - secondsOfDay(clock)), `${iso} ${id} ${mine[id]}`).toBeLessThanOrEqual(2);
    }
  }
});

// Jerusalem through 2027 by Rav Tukachinsky's luach, as sky-view.co.il's
// calculator gives it (read 2026-12-29): shema by the Magen Avraham and by the
// Gra, mincha gedola, sunset.
const TUKACHINSKY = {
  "2026-12-29": "08:20 09:08 12:10 16:48", "2027-01-15": "08:25 09:12 12:17 17:01", "2027-02-15": "08:20 09:05 12:22 17:28",
  "2027-03-15": "08:03 08:47 12:17 17:49", "2027-04-15": "08:36 09:23 13:10 19:09", "2027-05-15": "08:15 09:07 13:08 19:30",
  "2027-06-15": "08:07 09:04 13:13 19:48", "2027-06-21": "08:08 09:05 13:15 19:50", "2027-07-15": "08:17 09:12 13:19 19:49",
  "2027-08-15": "08:32 09:22 13:16 19:27", "2027-09-15": "08:41 09:26 13:04 18:49", "2027-10-15": "08:48 09:32 12:54 18:11",
  "2027-11-15": "07:57 08:43 11:52 16:44", "2027-12-15": "08:13 09:01 12:03 16:41",
};
// How many minutes each may be before and after the luach's. Sunset is by the
// height alone, and in early summer comes up to 4 later than the luach's; the
// luach's dawn is then a few minutes earlier than 19.75°, and shema by it with it.
const ALLOWED = { shemaMga: [-1, 4], shemaGra: [-1, 1], minchaGedola: [0, 3], sunset: [0, 4] };

test("degrees: the rules of the luach it is named after", () => {
  for (const [iso, line] of Object.entries(TUKACHINSKY)) {
    const day = Object.fromEntries(zmanimFor(iso, jerusalem, "degrees").map((z) => [z.id, z.at]));
    line.split(" ").forEach((clock, i) => {
      const id = Object.keys(ALLOWED)[i];
      const off = (secondsOfDay(seconds.format(day[id])) - secondsOfDay(clock) * 60) / 60;
      expect(off, `${iso} ${id}`).toBeGreaterThanOrEqual(ALLOWED[id][0]);
      expect(off, `${iso} ${id}`).toBeLessThanOrEqual(ALLOWED[id][1]);
    });
    expect(day.minchaGedola - day.chatzot, iso).toBeGreaterThanOrEqual(30 * 60_000);
  }
  expect(["safed", "tiberias"].map((id) => candleMinutes(cityById(id), "degrees"))).toEqual([30, 30]);
  expect(["safed", "tiberias"].map((id) => candleMinutes(cityById(id), "zmaniyot"))).toEqual([20, 20]);
});

test("degrees unless the luach is chosen", () => {
  expect(DAWN_METHODS[0]).toBe("degrees");
  expect(methodById("zmaniyot")).toBe("zmaniyot");
  expect([methodById(null), methodById("fixed")]).toEqual(["degrees", "degrees"]);
  expect(zmanimFor("2026-12-20", jerusalem)).toEqual(zmanimFor("2026-12-20", jerusalem, "degrees"));
});

// "zmaniyot" is held to לוח אור החיים's own tables for 10 Tevet 5787
// (karvenu.co.il, read 2026-12-20). The luach rounds to the nearest minute and
// this page the careful way, so a time may be a minute off on the strict side;
// the exact instant is within a minute and a half of the luach's.
const LUACH = {
  jerusalem: { alot72: "05:28", misheyakir: "05:33", sunrise: "06:29", shemaMga: "08:32", shemaGra: "09:03", tefilaMga: "09:34", tefilaGra: "09:54", chatzot: "11:37", minchaGedola: "12:07", minchaKetana: "14:36", plag: "15:51", sunset: "16:44", tzeit: "16:55", rabbenuTam: "17:45" },
  telAviv: { alot72: "05:35", misheyakir: "05:41", sunrise: "06:36", shemaMga: "08:37", shemaGra: "09:07", tefilaMga: "09:37", tefilaGra: "09:58", chatzot: "11:38", minchaGedola: "12:08", minchaKetana: "14:35", plag: "15:49", sunset: "16:41", tzeit: "16:52", rabbenuTam: "17:41" },
};
// Every other city: dawn, sunrise, sunset, plag, mincha gedola, nightfall.
const LUACH_SHORT = {
  haifa: "05:33 06:34 16:41 15:49 12:08 16:53", bneiBrak: "05:35 06:35 16:41 15:49 12:08 16:52", petahTikva: "05:35 06:35 16:41 15:49 12:08 16:52",
  beerSheva: "05:31 06:32 16:45 15:52 12:08 16:56", ashdod: "05:35 06:36 16:42 15:51 12:09 16:54", netanya: "05:36 06:36 16:40 15:48 12:08 16:51",
  beitShemesh: "05:31 06:32 16:43 15:51 12:08 16:54", modiin: "05:32 06:33 16:42 15:50 12:07 16:54", tiberias: "05:36 06:36 16:35 15:44 12:05 16:46",
  safed: "05:30 06:31 16:40 15:48 12:06 16:51", eilat: "05:29 06:30 16:45 15:53 12:08 16:57",
};
// Every other city in the luach, 21.12.2026 (11 Tevet): the same six times.
const LUACH_MORE = {
  evenYehuda: "05:36 06:36 16:41 15:49 12:08 16:52",
  ofakim: "05:33 06:34 16:45 15:53 12:10 16:56",
  orYehuda: "05:36 06:36 16:41 15:49 12:09 16:52",
  orAkiva: "05:37 06:37 16:39 15:48 12:08 16:51",
  alonShvut: "05:28 06:30 16:45 15:53 12:08 16:57",
  elad: "05:34 06:34 16:42 15:50 12:08 16:53",
  elkana: "05:33 06:34 16:42 15:50 12:08 16:53",
  efrat: "05:28 06:30 16:45 15:53 12:07 16:57",
  ariel: "05:31 06:32 16:43 15:51 12:07 16:54",
  ashkelon: "05:36 06:36 16:43 15:51 12:10 16:55",
  beerYaakov: "05:35 06:35 16:42 15:50 12:09 16:53",
  beitEl: "05:29 06:30 16:44 15:52 12:07 16:55",
  beitShean: "05:35 06:36 16:36 15:45 12:06 16:48",
  beitarIllit: "05:29 06:30 16:45 15:52 12:08 16:56",
  batYam: "05:36 06:36 16:42 15:50 12:09 16:53",
  givatZeev: "05:29 06:31 16:44 15:52 12:07 16:56",
  givatayim: "05:35 06:36 16:42 15:50 12:09 16:53",
  gedera: "05:35 06:35 16:42 15:51 12:09 16:54",
  ganYavne: "05:35 06:36 16:43 15:51 12:09 16:54",
  dimona: "05:28 06:30 16:46 15:53 12:08 16:57",
  hodHasharon: "05:35 06:36 16:41 15:49 12:08 16:52",
  herzliya: "05:36 06:36 16:41 15:49 12:09 16:52",
  zichronYaakov: "05:35 06:36 16:41 15:49 12:08 16:52",
  hadera: "05:36 06:37 16:40 15:48 12:08 16:51",
  holon: "05:36 06:36 16:42 15:50 12:09 16:53",
  hatzor: "05:33 06:33 16:38 15:47 12:06 16:50",
  tiratCarmel: "05:37 06:37 16:39 15:48 12:08 16:50",
  yavne: "05:36 06:36 16:42 15:50 12:09 16:53",
  yehud: "05:35 06:35 16:41 15:50 12:08 16:53",
  yokneam: "05:35 06:35 16:40 15:48 12:08 16:51",
  yeruham: "05:29 06:30 16:46 15:54 12:08 16:58",
  kochavYaakov: "05:29 06:30 16:44 15:51 12:07 16:55",
  kfarChabad: "05:35 06:36 16:41 15:50 12:09 16:53",
  kfarSaba: "05:35 06:36 16:41 15:49 12:08 16:52",
  karmiel: "05:34 06:35 16:39 15:48 12:07 16:51",
  lod: "05:35 06:35 16:42 15:50 12:08 16:53",
  migdalHaemek: "05:34 06:35 16:40 15:48 12:07 16:51",
  modiinIllit: "05:32 06:33 16:43 15:51 12:08 16:54",
  mazkeretBatya: "05:34 06:35 16:42 15:50 12:09 16:53",
  maaleAdumim: "05:29 06:30 16:43 15:51 12:07 16:55",
  maalot: "05:33 06:34 16:40 15:48 12:07 16:51",
  mitzpeRamon: "05:27 06:29 16:49 15:56 12:09 17:00",
  nahariya: "05:38 06:38 16:38 15:46 12:08 16:49",
  nofHagalil: "05:32 06:33 16:40 15:48 12:07 16:52",
  nessZiona: "05:35 06:36 16:42 15:50 12:09 16:53",
  netivot: "05:33 06:35 16:45 15:53 12:10 16:56",
  akko: "05:38 06:38 16:38 15:46 12:08 16:49",
  emanuel: "05:32 06:33 16:42 15:50 12:07 16:54",
  afula: "05:35 06:35 16:38 15:47 12:07 16:50",
  ofra: "05:29 06:30 16:44 15:51 12:07 16:55",
  arad: "05:28 06:29 16:45 15:53 12:07 16:57",
  pardesHana: "05:36 06:36 16:40 15:48 12:08 16:51",
  kedumim: "05:32 06:33 16:42 15:50 12:07 16:53",
  komemiyut: "05:34 06:35 16:43 15:51 12:09 16:55",
  katzrin: "05:32 06:33 16:38 15:46 12:05 16:49",
  kiryatOno: "05:35 06:36 16:41 15:50 12:09 16:53",
  kiryatArba: "05:28 06:29 16:46 15:53 12:08 16:57",
  kiryatAta: "05:37 06:37 16:39 15:47 12:08 16:50",
  kiryatBialik: "05:37 06:37 16:38 15:47 12:08 16:49",
  kiryatGat: "05:33 06:34 16:44 15:51 12:09 16:55",
  kiryatTivon: "05:35 06:35 16:40 15:48 12:08 16:51",
  kiryatYam: "05:38 06:38 16:38 15:47 12:08 16:49",
  kiryatYearim: "05:30 06:31 16:44 15:52 12:08 16:56",
  kiryatMotzkin: "05:37 06:38 16:38 15:47 12:08 16:49",
  kiryatMalachi: "05:35 06:35 16:43 15:51 12:09 16:54",
  kiryatEkron: "05:35 06:35 16:42 15:50 12:09 16:53",
  kiryatShmona: "05:34 06:35 16:37 15:45 12:06 16:48",
  karneiShomron: "05:33 06:33 16:42 15:50 12:08 16:53",
  roshHaayin: "05:34 06:35 16:41 15:50 12:08 16:53",
  roshPina: "05:33 06:33 16:39 15:47 12:06 16:50",
  rishonLezion: "05:35 06:36 16:42 15:50 12:09 16:53",
  rehovot: "05:35 06:35 16:42 15:50 12:09 16:54",
  rechasim: "05:36 06:36 16:39 15:47 12:08 16:50",
  ramla: "05:35 06:35 16:42 15:50 12:09 16:53",
  ramatGan: "05:35 06:36 16:41 15:50 12:09 16:53",
  raanana: "05:36 06:36 16:41 15:49 12:09 16:52",
  sderot: "05:34 06:35 16:44 15:52 12:10 16:55",
  shoham: "05:34 06:35 16:41 15:50 12:08 16:53",
  shilo: "05:30 06:31 16:43 15:51 12:07 16:54",
};
const shown = (iso, city = jerusalem, method = undefined) => boundariesOn(iso, city, method).map((b) => `${b.id} ${formatZman(b.at, b.roundUp)}`);
const minuteOf = (clock) => secondsOfDay(clock) * 60;
const nearLuach = (at, clock) => Math.abs(secondsOfDay(seconds.format(at)) - minuteOf(clock)) <= 90;

test("the luach: every city's times, 10 and 11 Tevet 5787", () => {
  const short = ["alot72", "sunrise", "sunset", "plag", "minchaGedola", "tzeit"];
  const tables = { ...Object.fromEntries(Object.entries(LUACH_SHORT).map(([id, line]) => [id, Object.fromEntries(line.split(" ").map((c, i) => [short[i], c]))])), ...LUACH };
  const more = Object.fromEntries(Object.entries(LUACH_MORE).map(([id, line]) => [id, Object.fromEntries(line.split(" ").map((c, i) => [short[i], c]))]));
  // Every city on the page is in the luach, and no city twice.
  expect([...Object.keys(tables), ...Object.keys(more)].sort()).toEqual(CITIES.filter((c) => !isAbroad(c)).map((c) => c.id).sort());
  for (const [iso, table] of [["2026-12-20", tables], ["2026-12-21", more]]) {
    for (const [id, times] of Object.entries(table)) {
      const mine = Object.fromEntries(zmanimFor(iso, cityById(id), "zmaniyot").map((z) => [z.id, z.at]));
      for (const [zman, clock] of Object.entries(times)) {
        expect(nearLuach(mine[zman], clock), `${id} ${zman} ${seconds.format(mine[zman])} vs ${clock}`).toBe(true);
      }
    }
  }
});

test("the luach: its rules, in seasonal minutes", () => {
  const z = Object.fromEntries(zmanimFor("2026-12-20", jerusalem, "zmaniyot").map((x) => [x.id, x.at]));
  const minute = (z.sunset - z.sunrise) / 720;
  const close = (a, b) => expect(Math.abs(a - b)).toBeLessThan(1000);
  close(z.sunrise - z.alot72, 72 * minute);
  close(z.sunrise - z.alot90, 90 * minute);
  close(z.sunrise - z.misheyakir, 66 * minute);
  close(z.tzeit - z.sunset, 13.5 * minute);
  close(z.rabbenuTam - z.sunset, 72 * minute);
  close(z.tzeit - z.plag, 75 * minute);
  // In winter half a seasonal hour is less than 30 minutes, so 30.
  close(z.minchaGedola - z.chatzot, 30 * 60_000);
  const summer = Object.fromEntries(zmanimFor("2026-06-21", jerusalem, "zmaniyot").map((x) => [x.id, x.at]));
  close(summer.minchaGedola - summer.chatzot, (summer.sunset - summer.sunrise) / 24);
});

test("the luach: Shabbat, candles and fasts", () => {
  expect(shown("2026-12-20", jerusalem, "zmaniyot")).toEqual(["fastBegins 05:27", "fastEnds 17:05"]);
  expect(shown("2026-12-25", jerusalem, "zmaniyot")).toEqual(["candles 16:06"]);
  // 20 minutes, not Haifa's own 30; the luach rounds to 16:24.
  expect(shown("2026-12-25", cityById("haifa"), "zmaniyot")).toEqual(["candles 16:23"]);
  expect(shown("2026-12-26", jerusalem, "zmaniyot")).toEqual(["restEnds 17:18", "restEndsRabbenuTam 17:49"]);
  expect([candleMinutes(cityById("haifa"), "zmaniyot"), candleMinutes(cityById("haifa"), "degrees"), candleMinutes(jerusalem, "zmaniyot")]).toEqual([20, 30, 40]);
});

test("every city's times run in order, all year, by each method", () => {
  for (const method of DAWN_METHODS) {
    for (const city of CITIES) {
      for (let iso = "2026-01-01"; iso < "2027-01-01"; iso = addDays(iso, 17)) {
        const zmanim = zmanimFor(iso, city, method);
        // Only a dawn by degrees, and the Magen Avraham's hours counted from
        // it, may fail to come — on a northern summer night.
        const missing = zmanim.filter((z) => z.at === null).map((z) => z.id);
        expect(missing.every((id) => method === "degrees" && ["alot90", "alot72", "misheyakir", "shemaMga", "tefilaMga"].includes(id)), `${method} ${city.id} ${iso} ${missing}`).toBe(true);
        const came = zmanim.filter((z) => z.at !== null);
        expect(came.every((z) => Number.isFinite(z.at)), `${method} ${city.id} ${iso}`).toBe(true);
        // Two pairs may change places in the far north, by degrees, and that is
        // the sky, not a fault: the Magen Avraham's long day ends tefila before
        // the Gra ends shema (Manchester in winter, Seattle in July), and in
        // summer the stars come out after Rabbenu Tam's fixed 72 minutes
        // (Copenhagen).
        const MAY_SWAP = { "shemaGra>tefilaMga": 47, "tzeit>rabbenuTam": 52 };
        for (let i = 1; i < came.length; i += 1) {
          const pair = `${came[i - 1].id}>${came[i].id}`;
          const swapped = came[i].at < came[i - 1].at;
          expect(!swapped || (method === "degrees" && city.lat > MAY_SWAP[pair]), `${method} ${city.id} ${iso} ${pair}`).toBe(true);
        }
        // Shabbat always goes out, and a fast always ends.
        expect(Number.isFinite(boundariesOn(addDays(iso, 6 - (new Date(iso).getUTCDay())), city, method).find((b) => b.id === "restEnds")?.at ?? 0), `${method} ${city.id} ${iso}`).toBe(true);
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

test("the wall: a time gives way at the minute shown for it, and is soon in the minute before", () => {
  const clock = (time) => Date.parse(`2026-12-20T${time}+02:00`);
  const wall = (time) => { const w = wallTimes(clock(time), jerusalem, "degrees"); return [w.next.id, w.soon, w.isTomorrow]; };
  const shownFor = (id) => { const z = zmanimFor("2026-12-20", jerusalem, "degrees").find((x) => x.id === id); return formatZman(z.at, z.roundUp); };
  // Midday, 11:36:40, is shown as 11:36; nightfall, 17:11:27, as 17:12.
  expect([shownFor("chatzot"), shownFor("tzeit")]).toEqual(["11:36", "17:12"]);
  expect(wall("11:34:59")).toEqual(["chatzot", false, false]);
  expect(wall("11:35:00")).toEqual(["chatzot", true, false]);
  expect(wall("11:36:00")[0]).toBe("minchaGedola");
  expect(wall("17:11:59")).toEqual(["tzeit", true, false]);
  expect(wall("17:12:00")).toEqual(["rabbenuTam", false, false]);
  // After the last of today's, tomorrow's first.
  expect(wall("23:50:00")).toEqual(["alot90", false, true]);
});

test("a sun that never sinks that low is null, not NaN", () => {
  expect(sunCrossing("2026-06-21", { lat: 60, lng: 25 }, 16.1, true)).toBeNull();
});

test("Israel's day, not the machine's", () => {
  expect(israelToday(Date.UTC(2026, 11, 20, 21, 59))).toBe("2026-12-20");
  expect(israelToday(Date.UTC(2026, 11, 20, 22, 1))).toBe("2026-12-21");
});


test("Shabbat comes in by the city's custom and goes out twice", () => {
  expect(shown("2026-12-25")).toEqual(["candles 16:06"]);
  expect(shown("2026-12-26")).toEqual(["restEnds 17:22", "restEndsRabbenuTam 18:00"]);
  expect(shown("2026-12-23")).toEqual([]);
  const sunset = zmanimFor("2026-12-25", cityById("haifa")).find((z) => z.id === "sunset").at;
  expect(sunset - boundariesOn("2026-12-25", cityById("haifa"))[0].at).toBe(30 * 60_000);
});

test("yom tov after Shabbat is lit for only after nightfall", () => {
  // Rosh Hashanah 5787: Shabbat and Sunday.
  expect(shown("2026-09-11")).toEqual(["candles 18:15"]);
  expect(shown("2026-09-12")).toEqual(["candlesNight 19:26"]);
  expect(shown("2026-09-13")).toEqual(["restEnds 19:25", "restEndsRabbenuTam 20:05"]);
  // Shavuot 5787 is a Friday: for Shabbat the candles are lit before sunset.
  expect(boundariesOn("2027-06-11", jerusalem).map((b) => b.id)).toEqual(["candles"]);
});

test("fasts: from dawn, and Tisha B'Av from the evening before", () => {
  // The 90 minutes' dawn, by the chosen method.
  expect(shown("2026-12-20")).toEqual(["fastBegins 04:58", "fastEnds 17:12"]);
  // 9 Av 5785 was Shabbat, so the fast began as Shabbat went out.
  expect(boundariesOn("2025-08-02", jerusalem).map((b) => b.id)).toEqual(["fastBegins", "restEnds", "restEndsRabbenuTam"]);
  expect(boundariesOn("2025-08-03", jerusalem).map((b) => b.id)).toEqual(["fastEnds"]);
});

test("the week's Shabbat, and the whole stretch when a holiday touches it", () => {
  const week = shabbatOf("2026-12-20", jerusalem);
  expect([week.eve, week.shabbat, week.last]).toEqual(["2026-12-25", "2026-12-26", "2026-12-26"]);
  expect(formatZman(week.begins.at)).toBe("16:06");
  expect(shabbatOf("2026-12-26", jerusalem).shabbat).toBe("2026-12-26");

  const newYear = shabbatOf("2026-09-08", jerusalem);
  expect([newYear.eve, newYear.last]).toEqual(["2026-09-11", "2026-09-13"]);
  const shavuot = shabbatOf("2027-06-08", jerusalem);
  expect([shavuot.eve, shavuot.last]).toEqual(["2027-06-10", "2027-06-12"]);
  expect(shavuot.begins && shavuot.ends && shavuot.endsRabbenuTam).toBeTruthy();
});

// Abroad, "degrees" is held to @hebcal/core 6.17 too: over 2026–2027 in New
// York, Los Angeles, Paris, Sydney, Buenos Aires and Auckland the two agreed to
// the second, in London and Moscow to 20 seconds (a summer night when the sun
// barely sinks to the angle), and on the same 151 nights neither had a dawn.
const NEW_YORK = { alot90: "05:27:37", alot72: "05:47:39", sunrise: "07:16:03", shemaGra: "09:34:52", chatzot: "11:53:41", sunset: "16:31:20", tzeit: "17:08:40" };

test("abroad: the city's own clock and its own date", () => {
  const newYork = cityById("newYork");
  const local = new Intl.DateTimeFormat("en-GB", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const mine = Object.fromEntries(zmanimFor("2026-12-20", newYork, "degrees").map((z) => [z.id, z.at]));
  for (const [id, clock] of Object.entries(NEW_YORK)) {
    expect(Math.abs(secondsOfDay(local.format(mine[id])) - secondsOfDay(clock)), id).toBeLessThanOrEqual(2);
  }
  expect(formatZman(mine.sunset, false, newYork)).toBe("16:31");
  expect(formatZman(mine.sunset)).toBe("23:31"); // the same instant in Israel
  // 10:00 in Israel is still yesterday in Los Angeles, already tonight in Auckland.
  const at = Date.UTC(2026, 11, 21, 8, 0);
  expect([todayIn(cityById("losAngeles"), at), israelToday(at), todayIn(cityById("auckland"), at)]).toEqual(["2026-12-21", "2026-12-21", "2026-12-21"]);
  expect(todayIn(cityById("losAngeles"), Date.UTC(2026, 11, 21, 7, 0))).toBe("2026-12-20");
  expect(todayIn(cityById("auckland"), Date.UTC(2026, 11, 20, 11, 30))).toBe("2026-12-21");
  // Candles 18 minutes before sunset, as is the custom abroad.
  const week = shabbatOf("2026-12-20", newYork, "degrees");
  expect([week.begins, week.ends, week.endsRabbenuTam].map((b) => formatZman(b.at, b.roundUp, newYork))).toEqual(["16:16", "17:21", "17:47"]);
});

test("abroad: a northern summer night has no dawn by degrees, and says so rather than guess", () => {
  const london = cityById("london");
  expect(zmanimFor("2026-06-21", london, "degrees").filter((z) => z.at === null).map((z) => z.id)).toEqual(["alot90", "alot72", "shemaMga", "tefilaMga"]);
  expect(formatZman(null)).toBe("—");
  // Seasonal minutes always come.
  expect(zmanimFor("2026-06-21", london, "zmaniyot").every((z) => Number.isFinite(z.at))).toBe(true);
  // 17 Tammuz 5786: the fast's dawn does not come, and is listed first.
  expect(boundariesOn("2026-07-02", london, "degrees").map((b) => [b.id, b.at === null])).toEqual([["fastBegins", true], ["fastEnds", false]]);
});

test("abroad: two days of yom tov, each lit for, the second only after the first goes out", () => {
  const london = cityById("london");
  const shown = (iso, city) => boundariesOn(iso, city, "degrees").map((b) => (city === london ? `${b.id} ${formatZman(b.at, b.roundUp, london)}` : b.id));
  // Pesach 5787 begins on Thursday 22 April 2027.
  expect(shown("2027-04-21", london)).toEqual(["candles 19:48"]);
  expect(shown("2027-04-22", london)).toEqual(["candlesNight 21:04"]);
  expect(shown("2027-04-23", london)).toEqual(["candles 19:52"]);
  expect(shown("2027-04-24", london)).toEqual(["restEnds 21:08", "restEndsRabbenuTam 21:24"]);
  expect(shown("2027-04-29", london)).toEqual(["restEnds 21:18", "restEndsRabbenuTam 21:33"]);
  // In Israel the first day goes out, and the eighth is a weekday.
  expect(shown("2027-04-22", jerusalem)).toEqual(["restEnds", "restEndsRabbenuTam"]);
  expect(shown("2027-04-29", jerusalem)).toEqual([]);
  // The stretch of holy days from Thursday to Shabbat.
  const week = shabbatOf("2027-04-20", london, "degrees");
  expect([week.eve, week.last]).toEqual(["2027-04-21", "2027-04-24"]);
});

test("cities abroad: each on a real clock, and none so far north that Shabbat cannot go out", () => {
  const abroad = CITIES.filter(isAbroad);
  expect(abroad.length).toBeGreaterThan(100);
  for (const city of abroad) {
    expect(() => new Intl.DateTimeFormat("en", { timeZone: city.tz }), city.id).not.toThrow();
    expect(city.lat, city.id).toBeLessThan(57);
    expect([city.candles, city.height], city.id).toEqual([18, 0]);
  }
  expect(new Set(CITIES.map((c) => c.id)).size).toBe(CITIES.length);
});
