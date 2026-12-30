// The halachic times of a day in a city, in Israel or abroad, and when
// Shabbat, a holiday and a fast begin and end. Every time is an instant;
// formatZman words it on the city's own clock. A city abroad keeps the
// diaspora's holidays (jewishHolidays.js), so its yom tov is two days. Each time's reckoning is said to the reader beside it
// (calendar.json → zmanim.notes, boundaries.notes, shabbat.*Note).
//
// Two methods, the reader's choice (DAWN_METHODS; the owner, 2026-12-20):
//
//   degrees   "לוח ארץ ישראל", the default, after Rav Tukachinsky's luach (held
//             to it in zmanim.test.js, 2026-12-30). Dawn when the sun is 16.1°
//             below the horizon (standing for 72 minutes) and 19.75° (for 90);
//             a fast begins by the earlier · talit 11.5° · nightfall and the end
//             of a fast 7.083° (three medium stars), the end of Shabbat and yom
//             tov 8.5° (three small stars) · Rabbenu Tam 72 minutes after sunset
//             · the Magen Avraham's day from the 90 minutes' dawn, 19.75°, to
//             19.75° after sunset — never from 16.1°, which ends shema some ten
//             minutes later than the luach.
//
//   zmaniyot  "לוח אור החיים", which follows Rav Ovadia Yosef's rulings, as its
//             published tables show them (karvenu.co.il, checked 2026-12-20).
//             A seasonal minute is a 720th of the day from sunrise to sunset:
//             dawn 72 of them before sunrise (90 is shown too), and a fast
//             begins then · talit 66 before sunrise · nightfall 13.5 after
//             sunset · Rabbenu Tam 72 after it · the Magen Avraham's day from
//             dawn to Rabbenu Tam · plag an hour and a quarter
//             (seasonal) before nightfall · a fast ends 20 minutes after sunset,
//             Shabbat and yom tov 30 minutes after it · candles 20 minutes
//             before sunset, in Jerusalem 40.
//
// Both: sunrise and sunset by the city's height (CITIES → height), the Gra's
// hours (sof zman shema and tefila, midday, mincha ketana) from one to the
// other, mincha gedola half a seasonal hour after midday and never less than 30
// minutes, midnight half-way from sunset to the next sunrise.
//
// Far enough north, on a summer night the sun does not sink to 16.1° or 19.75°
// (London from May to July; to 19.75° in Paris too), so by "degrees" there is no dawn, nor a Magen
// Avraham's day reckoned from it: such a time is `null`, shown as "—" with a
// word to ask a rabbi, never invented.

import { addDays } from "./hebrewCalendar";
import { holidaysOn, isShabbat, isYomTov, shabbatOnOrAfter } from "./jewishHolidays";
import { HORIZON, sunCrossing } from "./solarTimes";

const MINUTE = 60_000;

export const DAWN_METHODS = ["degrees", "zmaniyot"];
export const methodById = (id) => (DAWN_METHODS.includes(id) ? id : DAWN_METHODS[0]);
const byLuach = (method) => method === "zmaniyot";

// `candles` is the local custom: how many minutes before sunset the candles are
// lit (by "degrees"; candleMinutes). `height` (metres) is the one that gives לוח אור החיים's own sunrise and
// sunset for the city, fitted to its tables for 20.12.2026 (to 20 seconds in
// every city): its sunrise is the visible one, so the hills around count too,
// which is why Tiberias, below sea level, and Eilat, under its mountains, are
// at 0. The names are calendar.json → cities.<id>.
export const CITIES = [
  { id: "jerusalem", lat: 31.7683, lng: 35.2137, candles: 40, height: 900 },
  { id: "telAviv", lat: 32.0853, lng: 34.7818, candles: 20, height: 40 },
  { id: "haifa", lat: 32.794, lng: 34.9896, candles: 30, height: 460 },
  { id: "bneiBrak", lat: 32.0849, lng: 34.8352, candles: 20, height: 70 },
  { id: "petahTikva", lat: 32.084, lng: 34.8878, candles: 40, height: 80 },
  { id: "beerSheva", lat: 31.253, lng: 34.7915, candles: 20, height: 340 },
  { id: "ashdod", lat: 31.8044, lng: 34.6553, candles: 20, height: 20 },
  { id: "netanya", lat: 32.3215, lng: 34.8532, candles: 20, height: 40 },
  { id: "beitShemesh", lat: 31.747, lng: 34.9881, candles: 20, height: 340 },
  { id: "modiin", lat: 31.8969, lng: 35.0104, candles: 20, height: 220 },
  { id: "tiberias", lat: 32.7959, lng: 35.531, candles: 30, height: 0 },
  { id: "safed", lat: 32.9646, lng: 35.496, candles: 30, height: 890 },
  { id: "eilat", lat: 29.5577, lng: 34.9519, candles: 20, height: 0 },
  // Every other city the luach publishes (karvenu.co.il/zmanim, 92 in all),
  // fitted to its tables for 21.12.2026.
  { id: "evenYehuda", lat: 32.2700, lng: 34.8870, candles: 20, height: 70 },
  { id: "ofakim", lat: 31.3140, lng: 34.6200, candles: 20, height: 160 },
  { id: "orYehuda", lat: 32.0290, lng: 34.8560, candles: 20, height: 30 },
  { id: "orAkiva", lat: 32.5080, lng: 34.9200, candles: 20, height: 10 },
  { id: "alonShvut", lat: 31.6550, lng: 35.1300, candles: 20, height: 860 },
  { id: "elad", lat: 32.0520, lng: 34.9510, candles: 20, height: 210 },
  { id: "elkana", lat: 32.1100, lng: 35.0330, candles: 20, height: 230 },
  { id: "efrat", lat: 31.6530, lng: 35.1500, candles: 20, height: 860 },
  { id: "ariel", lat: 32.1060, lng: 35.1870, candles: 20, height: 570 },
  { id: "ashkelon", lat: 31.6690, lng: 34.5715, candles: 20, height: 40 },
  { id: "beerYaakov", lat: 31.9420, lng: 34.8340, candles: 20, height: 100 },
  { id: "beitEl", lat: 31.9440, lng: 35.2240, candles: 20, height: 930 },
  { id: "beitShean", lat: 32.4970, lng: 35.4960, candles: 20, height: 0 },
  { id: "beitarIllit", lat: 31.6960, lng: 35.1150, candles: 20, height: 900 },
  { id: "batYam", lat: 32.0170, lng: 34.7500, candles: 20, height: 60 },
  { id: "givatZeev", lat: 31.8600, lng: 35.1700, candles: 20, height: 690 },
  { id: "givatayim", lat: 32.0700, lng: 34.8120, candles: 20, height: 80 },
  { id: "gedera", lat: 31.8140, lng: 34.7790, candles: 20, height: 60 },
  { id: "ganYavne", lat: 31.7870, lng: 34.7060, candles: 20, height: 60 },
  { id: "dimona", lat: 31.0700, lng: 35.0330, candles: 20, height: 590 },
  { id: "hodHasharon", lat: 32.1500, lng: 34.8880, candles: 20, height: 50 },
  { id: "herzliya", lat: 32.1630, lng: 34.8440, candles: 20, height: 50 },
  { id: "zichronYaakov", lat: 32.5700, lng: 34.9530, candles: 20, height: 170 },
  { id: "hadera", lat: 32.4340, lng: 34.9190, candles: 20, height: 30 },
  { id: "holon", lat: 32.0110, lng: 34.7750, candles: 20, height: 60 },
  { id: "hatzor", lat: 32.9810, lng: 35.5420, candles: 20, height: 350 },
  { id: "tiratCarmel", lat: 32.7600, lng: 34.9720, candles: 20, height: 50 },
  { id: "yavne", lat: 31.8780, lng: 34.7390, candles: 20, height: 40 },
  { id: "yehud", lat: 32.0330, lng: 34.8900, candles: 20, height: 70 },
  { id: "yokneam", lat: 32.6590, lng: 35.1100, candles: 20, height: 200 },
  { id: "yeruham", lat: 30.9870, lng: 34.9290, candles: 20, height: 530 },
  { id: "kochavYaakov", lat: 31.8810, lng: 35.2430, candles: 20, height: 880 },
  { id: "kfarChabad", lat: 31.9880, lng: 34.8520, candles: 20, height: 20 },
  { id: "kfarSaba", lat: 32.1750, lng: 34.9070, candles: 20, height: 50 },
  { id: "karmiel", lat: 32.9190, lng: 35.2950, candles: 20, height: 230 },
  { id: "lod", lat: 31.9510, lng: 34.8950, candles: 20, height: 100 },
  { id: "migdalHaemek", lat: 32.6750, lng: 35.2400, candles: 20, height: 210 },
  { id: "modiinIllit", lat: 31.9330, lng: 35.0420, candles: 20, height: 340 },
  { id: "mazkeretBatya", lat: 31.8530, lng: 34.8460, candles: 20, height: 70 },
  { id: "maaleAdumim", lat: 31.7770, lng: 35.2980, candles: 20, height: 640 },
  { id: "maalot", lat: 33.0160, lng: 35.2730, candles: 20, height: 490 },
  { id: "mitzpeRamon", lat: 30.6100, lng: 34.8010, candles: 20, height: 890 },
  { id: "nahariya", lat: 33.0060, lng: 35.0940, candles: 20, height: 20 },
  { id: "nofHagalil", lat: 32.7070, lng: 35.3240, candles: 20, height: 430 },
  { id: "nessZiona", lat: 31.9300, lng: 34.7980, candles: 20, height: 50 },
  { id: "netivot", lat: 31.4230, lng: 34.5880, candles: 20, height: 130 },
  { id: "akko", lat: 32.9270, lng: 35.0830, candles: 20, height: 10 },
  { id: "emanuel", lat: 32.1610, lng: 35.1350, candles: 20, height: 350 },
  { id: "afula", lat: 32.6080, lng: 35.2890, candles: 20, height: 60 },
  { id: "ofra", lat: 31.9560, lng: 35.2620, candles: 20, height: 940 },
  { id: "arad", lat: 31.2590, lng: 35.2130, candles: 20, height: 720 },
  { id: "pardesHana", lat: 32.4720, lng: 34.9700, candles: 20, height: 70 },
  { id: "kedumim", lat: 32.2130, lng: 35.1580, candles: 20, height: 380 },
  { id: "komemiyut", lat: 31.6260, lng: 34.7700, candles: 20, height: 70 },
  { id: "katzrin", lat: 32.9930, lng: 35.6920, candles: 20, height: 360 },
  { id: "kiryatOno", lat: 32.0630, lng: 34.8550, candles: 20, height: 30 },
  { id: "kiryatArba", lat: 31.5330, lng: 35.1220, candles: 20, height: 1130 },
  { id: "kiryatAta", lat: 32.8060, lng: 35.1060, candles: 20, height: 60 },
  { id: "kiryatBialik", lat: 32.8270, lng: 35.0860, candles: 20, height: 30 },
  { id: "kiryatGat", lat: 31.6100, lng: 34.7640, candles: 20, height: 200 },
  { id: "kiryatTivon", lat: 32.7180, lng: 35.1260, candles: 20, height: 230 },
  { id: "kiryatYam", lat: 32.8490, lng: 35.0690, candles: 20, height: 10 },
  { id: "kiryatYearim", lat: 31.8040, lng: 35.1030, candles: 20, height: 650 },
  { id: "kiryatMotzkin", lat: 32.8370, lng: 35.0770, candles: 20, height: 10 },
  { id: "kiryatMalachi", lat: 31.7310, lng: 34.7460, candles: 20, height: 100 },
  { id: "kiryatEkron", lat: 31.8590, lng: 34.8200, candles: 20, height: 80 },
  { id: "kiryatShmona", lat: 33.2070, lng: 35.5700, candles: 20, height: 180 },
  { id: "karneiShomron", lat: 32.1730, lng: 35.0960, candles: 20, height: 360 },
  { id: "roshHaayin", lat: 32.0950, lng: 34.9570, candles: 20, height: 80 },
  { id: "roshPina", lat: 32.9690, lng: 35.5420, candles: 20, height: 460 },
  { id: "rishonLezion", lat: 31.9640, lng: 34.8040, candles: 20, height: 50 },
  { id: "rehovot", lat: 31.8940, lng: 34.8110, candles: 20, height: 80 },
  { id: "rechasim", lat: 32.7490, lng: 35.0990, candles: 20, height: 90 },
  { id: "ramla", lat: 31.9290, lng: 34.8660, candles: 20, height: 90 },
  { id: "ramatGan", lat: 32.0820, lng: 34.8140, candles: 20, height: 40 },
  { id: "raanana", lat: 32.1840, lng: 34.8710, candles: 20, height: 60 },
  { id: "sderot", lat: 31.5250, lng: 34.5960, candles: 20, height: 100 },
  { id: "shoham", lat: 31.9990, lng: 34.9460, candles: 20, height: 60 },
  { id: "shilo", lat: 32.0530, lng: 35.2900, candles: 20, height: 680 },
  // Abroad (the owner, 2026-12-21): capitals, and cities with Jewish
  // communities, up to 57° north — beyond it a summer night is too light for
  // Shabbat to go out by the stars. Each on its own clock (`tz`), at sea level,
  // its candles 18 minutes before sunset, as is the custom abroad.
  { id: "newYork", lat: 40.7128, lng: -74.0060, candles: 18, height: 0, country: "US", tz: "America/New_York" },
  { id: "brooklyn", lat: 40.6782, lng: -73.9442, candles: 18, height: 0, country: "US", tz: "America/New_York" },
  { id: "lakewood", lat: 40.0821, lng: -74.2097, candles: 18, height: 0, country: "US", tz: "America/New_York" },
  { id: "monsey", lat: 41.1112, lng: -74.0685, candles: 18, height: 0, country: "US", tz: "America/New_York" },
  { id: "washington", lat: 38.9072, lng: -77.0369, candles: 18, height: 0, country: "US", tz: "America/New_York" },
  { id: "baltimore", lat: 39.2904, lng: -76.6122, candles: 18, height: 0, country: "US", tz: "America/New_York" },
  { id: "philadelphia", lat: 39.9526, lng: -75.1652, candles: 18, height: 0, country: "US", tz: "America/New_York" },
  { id: "boston", lat: 42.3601, lng: -71.0589, candles: 18, height: 0, country: "US", tz: "America/New_York" },
  { id: "miami", lat: 25.7617, lng: -80.1918, candles: 18, height: 0, country: "US", tz: "America/New_York" },
  { id: "atlanta", lat: 33.7490, lng: -84.3880, candles: 18, height: 0, country: "US", tz: "America/New_York" },
  { id: "cleveland", lat: 41.4993, lng: -81.6944, candles: 18, height: 0, country: "US", tz: "America/New_York" },
  { id: "detroit", lat: 42.3314, lng: -83.0458, candles: 18, height: 0, country: "US", tz: "America/Detroit" },
  { id: "chicago", lat: 41.8781, lng: -87.6298, candles: 18, height: 0, country: "US", tz: "America/Chicago" },
  { id: "dallas", lat: 32.7767, lng: -96.7970, candles: 18, height: 0, country: "US", tz: "America/Chicago" },
  { id: "denver", lat: 39.7392, lng: -104.9903, candles: 18, height: 0, country: "US", tz: "America/Denver" },
  { id: "losAngeles", lat: 34.0522, lng: -118.2437, candles: 18, height: 0, country: "US", tz: "America/Los_Angeles" },
  { id: "sanFrancisco", lat: 37.7749, lng: -122.4194, candles: 18, height: 0, country: "US", tz: "America/Los_Angeles" },
  { id: "seattle", lat: 47.6062, lng: -122.3321, candles: 18, height: 0, country: "US", tz: "America/Los_Angeles" },
  { id: "ottawa", lat: 45.4215, lng: -75.6972, candles: 18, height: 0, country: "CA", tz: "America/Toronto" },
  { id: "toronto", lat: 43.6532, lng: -79.3832, candles: 18, height: 0, country: "CA", tz: "America/Toronto" },
  { id: "montreal", lat: 45.5017, lng: -73.5673, candles: 18, height: 0, country: "CA", tz: "America/Toronto" },
  { id: "vancouver", lat: 49.2827, lng: -123.1207, candles: 18, height: 0, country: "CA", tz: "America/Vancouver" },
  { id: "mexicoCity", lat: 19.4326, lng: -99.1332, candles: 18, height: 0, country: "MX", tz: "America/Mexico_City" },
  { id: "panama", lat: 8.9824, lng: -79.5199, candles: 18, height: 0, country: "PA", tz: "America/Panama" },
  { id: "bogota", lat: 4.7110, lng: -74.0721, candles: 18, height: 0, country: "CO", tz: "America/Bogota" },
  { id: "caracas", lat: 10.4806, lng: -66.9036, candles: 18, height: 0, country: "VE", tz: "America/Caracas" },
  { id: "lima", lat: -12.0464, lng: -77.0428, candles: 18, height: 0, country: "PE", tz: "America/Lima" },
  { id: "brasilia", lat: -15.7939, lng: -47.8828, candles: 18, height: 0, country: "BR", tz: "America/Sao_Paulo" },
  { id: "saoPaulo", lat: -23.5505, lng: -46.6333, candles: 18, height: 0, country: "BR", tz: "America/Sao_Paulo" },
  { id: "rioDeJaneiro", lat: -22.9068, lng: -43.1729, candles: 18, height: 0, country: "BR", tz: "America/Sao_Paulo" },
  { id: "buenosAires", lat: -34.6037, lng: -58.3816, candles: 18, height: 0, country: "AR", tz: "America/Argentina/Buenos_Aires" },
  { id: "montevideo", lat: -34.9011, lng: -56.1645, candles: 18, height: 0, country: "UY", tz: "America/Montevideo" },
  { id: "santiago", lat: -33.4489, lng: -70.6693, candles: 18, height: 0, country: "CL", tz: "America/Santiago" },
  { id: "london", lat: 51.5074, lng: -0.1278, candles: 18, height: 0, country: "GB", tz: "Europe/London" },
  { id: "manchester", lat: 53.4808, lng: -2.2426, candles: 18, height: 0, country: "GB", tz: "Europe/London" },
  { id: "gateshead", lat: 54.9527, lng: -1.6034, candles: 18, height: 0, country: "GB", tz: "Europe/London" },
  { id: "dublin", lat: 53.3498, lng: -6.2603, candles: 18, height: 0, country: "IE", tz: "Europe/Dublin" },
  { id: "gibraltar", lat: 36.1408, lng: -5.3536, candles: 18, height: 0, country: "GI", tz: "Europe/Gibraltar" },
  { id: "paris", lat: 48.8566, lng: 2.3522, candles: 18, height: 0, country: "FR", tz: "Europe/Paris" },
  { id: "marseille", lat: 43.2965, lng: 5.3698, candles: 18, height: 0, country: "FR", tz: "Europe/Paris" },
  { id: "lyon", lat: 45.7640, lng: 4.8357, candles: 18, height: 0, country: "FR", tz: "Europe/Paris" },
  { id: "strasbourg", lat: 48.5734, lng: 7.7521, candles: 18, height: 0, country: "FR", tz: "Europe/Paris" },
  { id: "nice", lat: 43.7102, lng: 7.2620, candles: 18, height: 0, country: "FR", tz: "Europe/Paris" },
  { id: "brussels", lat: 50.8503, lng: 4.3517, candles: 18, height: 0, country: "BE", tz: "Europe/Brussels" },
  { id: "antwerp", lat: 51.2194, lng: 4.4025, candles: 18, height: 0, country: "BE", tz: "Europe/Brussels" },
  { id: "amsterdam", lat: 52.3676, lng: 4.9041, candles: 18, height: 0, country: "NL", tz: "Europe/Amsterdam" },
  { id: "luxembourg", lat: 49.6116, lng: 6.1319, candles: 18, height: 0, country: "LU", tz: "Europe/Luxembourg" },
  { id: "bern", lat: 46.9480, lng: 7.4474, candles: 18, height: 0, country: "CH", tz: "Europe/Zurich" },
  { id: "zurich", lat: 47.3769, lng: 8.5417, candles: 18, height: 0, country: "CH", tz: "Europe/Zurich" },
  { id: "geneva", lat: 46.2044, lng: 6.1432, candles: 18, height: 0, country: "CH", tz: "Europe/Zurich" },
  { id: "berlin", lat: 52.5200, lng: 13.4050, candles: 18, height: 0, country: "DE", tz: "Europe/Berlin" },
  { id: "frankfurt", lat: 50.1109, lng: 8.6821, candles: 18, height: 0, country: "DE", tz: "Europe/Berlin" },
  { id: "munich", lat: 48.1351, lng: 11.5820, candles: 18, height: 0, country: "DE", tz: "Europe/Berlin" },
  { id: "vienna", lat: 48.2082, lng: 16.3738, candles: 18, height: 0, country: "AT", tz: "Europe/Vienna" },
  { id: "rome", lat: 41.9028, lng: 12.4964, candles: 18, height: 0, country: "IT", tz: "Europe/Rome" },
  { id: "milan", lat: 45.4642, lng: 9.1900, candles: 18, height: 0, country: "IT", tz: "Europe/Rome" },
  { id: "madrid", lat: 40.4168, lng: -3.7038, candles: 18, height: 0, country: "ES", tz: "Europe/Madrid" },
  { id: "barcelona", lat: 41.3874, lng: 2.1686, candles: 18, height: 0, country: "ES", tz: "Europe/Madrid" },
  { id: "lisbon", lat: 38.7223, lng: -9.1393, candles: 18, height: 0, country: "PT", tz: "Europe/Lisbon" },
  { id: "copenhagen", lat: 55.6761, lng: 12.5683, candles: 18, height: 0, country: "DK", tz: "Europe/Copenhagen" },
  { id: "warsaw", lat: 52.2297, lng: 21.0122, candles: 18, height: 0, country: "PL", tz: "Europe/Warsaw" },
  { id: "krakow", lat: 50.0647, lng: 19.9450, candles: 18, height: 0, country: "PL", tz: "Europe/Warsaw" },
  { id: "prague", lat: 50.0755, lng: 14.4378, candles: 18, height: 0, country: "CZ", tz: "Europe/Prague" },
  { id: "bratislava", lat: 48.1486, lng: 17.1077, candles: 18, height: 0, country: "SK", tz: "Europe/Bratislava" },
  { id: "budapest", lat: 47.4979, lng: 19.0402, candles: 18, height: 0, country: "HU", tz: "Europe/Budapest" },
  { id: "bucharest", lat: 44.4268, lng: 26.1025, candles: 18, height: 0, country: "RO", tz: "Europe/Bucharest" },
  { id: "sofia", lat: 42.6977, lng: 23.3219, candles: 18, height: 0, country: "BG", tz: "Europe/Sofia" },
  { id: "belgrade", lat: 44.7866, lng: 20.4489, candles: 18, height: 0, country: "RS", tz: "Europe/Belgrade" },
  { id: "zagreb", lat: 45.8150, lng: 15.9819, candles: 18, height: 0, country: "HR", tz: "Europe/Zagreb" },
  { id: "athens", lat: 37.9838, lng: 23.7275, candles: 18, height: 0, country: "GR", tz: "Europe/Athens" },
  { id: "thessaloniki", lat: 40.6401, lng: 22.9444, candles: 18, height: 0, country: "GR", tz: "Europe/Athens" },
  { id: "istanbul", lat: 41.0082, lng: 28.9784, candles: 18, height: 0, country: "TR", tz: "Europe/Istanbul" },
  { id: "ankara", lat: 39.9334, lng: 32.8597, candles: 18, height: 0, country: "TR", tz: "Europe/Istanbul" },
  { id: "nicosia", lat: 35.1856, lng: 33.3823, candles: 18, height: 0, country: "CY", tz: "Asia/Nicosia" },
  { id: "larnaca", lat: 34.9182, lng: 33.6201, candles: 18, height: 0, country: "CY", tz: "Asia/Nicosia" },
  { id: "kyiv", lat: 50.4501, lng: 30.5234, candles: 18, height: 0, country: "UA", tz: "Europe/Kiev" },
  { id: "odesa", lat: 46.4825, lng: 30.7233, candles: 18, height: 0, country: "UA", tz: "Europe/Kiev" },
  { id: "dnipro", lat: 48.4647, lng: 35.0462, candles: 18, height: 0, country: "UA", tz: "Europe/Kiev" },
  { id: "uman", lat: 48.7484, lng: 30.2218, candles: 18, height: 0, country: "UA", tz: "Europe/Kiev" },
  { id: "chisinau", lat: 47.0105, lng: 28.8638, candles: 18, height: 0, country: "MD", tz: "Europe/Chisinau" },
  { id: "minsk", lat: 53.9006, lng: 27.5590, candles: 18, height: 0, country: "BY", tz: "Europe/Minsk" },
  { id: "vilnius", lat: 54.6872, lng: 25.2797, candles: 18, height: 0, country: "LT", tz: "Europe/Vilnius" },
  { id: "riga", lat: 56.9496, lng: 24.1052, candles: 18, height: 0, country: "LV", tz: "Europe/Riga" },
  { id: "moscow", lat: 55.7558, lng: 37.6173, candles: 18, height: 0, country: "RU", tz: "Europe/Moscow" },
  { id: "tbilisi", lat: 41.7151, lng: 44.8271, candles: 18, height: 0, country: "GE", tz: "Asia/Tbilisi" },
  { id: "baku", lat: 40.4093, lng: 49.8671, candles: 18, height: 0, country: "AZ", tz: "Asia/Baku" },
  { id: "tashkent", lat: 41.2995, lng: 69.2401, candles: 18, height: 0, country: "UZ", tz: "Asia/Tashkent" },
  { id: "rabat", lat: 34.0209, lng: -6.8416, candles: 18, height: 0, country: "MA", tz: "Africa/Casablanca" },
  { id: "casablanca", lat: 33.5731, lng: -7.5898, candles: 18, height: 0, country: "MA", tz: "Africa/Casablanca" },
  { id: "tunis", lat: 36.8065, lng: 10.1815, candles: 18, height: 0, country: "TN", tz: "Africa/Tunis" },
  { id: "djerba", lat: 33.8076, lng: 10.8451, candles: 18, height: 0, country: "TN", tz: "Africa/Tunis" },
  { id: "cairo", lat: 30.0444, lng: 31.2357, candles: 18, height: 0, country: "EG", tz: "Africa/Cairo" },
  { id: "addisAbaba", lat: 9.0300, lng: 38.7400, candles: 18, height: 0, country: "ET", tz: "Africa/Addis_Ababa" },
  { id: "johannesburg", lat: -26.2041, lng: 28.0473, candles: 18, height: 0, country: "ZA", tz: "Africa/Johannesburg" },
  { id: "capeTown", lat: -33.9249, lng: 18.4241, candles: 18, height: 0, country: "ZA", tz: "Africa/Johannesburg" },
  { id: "pretoria", lat: -25.7479, lng: 28.2293, candles: 18, height: 0, country: "ZA", tz: "Africa/Johannesburg" },
  { id: "abuDhabi", lat: 24.4539, lng: 54.3773, candles: 18, height: 0, country: "AE", tz: "Asia/Dubai" },
  { id: "dubai", lat: 25.2048, lng: 55.2708, candles: 18, height: 0, country: "AE", tz: "Asia/Dubai" },
  { id: "mumbai", lat: 19.0760, lng: 72.8777, candles: 18, height: 0, country: "IN", tz: "Asia/Kolkata" },
  { id: "newDelhi", lat: 28.6139, lng: 77.2090, candles: 18, height: 0, country: "IN", tz: "Asia/Kolkata" },
  { id: "kathmandu", lat: 27.7172, lng: 85.3240, candles: 18, height: 0, country: "NP", tz: "Asia/Kathmandu" },
  { id: "bangkok", lat: 13.7563, lng: 100.5018, candles: 18, height: 0, country: "TH", tz: "Asia/Bangkok" },
  { id: "singapore", lat: 1.3521, lng: 103.8198, candles: 18, height: 0, country: "SG", tz: "Asia/Singapore" },
  { id: "hongKong", lat: 22.3193, lng: 114.1694, candles: 18, height: 0, country: "HK", tz: "Asia/Hong_Kong" },
  { id: "beijing", lat: 39.9042, lng: 116.4074, candles: 18, height: 0, country: "CN", tz: "Asia/Shanghai" },
  { id: "shanghai", lat: 31.2304, lng: 121.4737, candles: 18, height: 0, country: "CN", tz: "Asia/Shanghai" },
  { id: "tokyo", lat: 35.6762, lng: 139.6503, candles: 18, height: 0, country: "JP", tz: "Asia/Tokyo" },
  { id: "canberra", lat: -35.2809, lng: 149.1300, candles: 18, height: 0, country: "AU", tz: "Australia/Sydney" },
  { id: "sydney", lat: -33.8688, lng: 151.2093, candles: 18, height: 0, country: "AU", tz: "Australia/Sydney" },
  { id: "melbourne", lat: -37.8136, lng: 144.9631, candles: 18, height: 0, country: "AU", tz: "Australia/Melbourne" },
  { id: "perth", lat: -31.9505, lng: 115.8605, candles: 18, height: 0, country: "AU", tz: "Australia/Perth" },
  { id: "wellington", lat: -41.2865, lng: 174.7762, candles: 18, height: 0, country: "NZ", tz: "Pacific/Auckland" },
  { id: "auckland", lat: -36.8485, lng: 174.7633, candles: 18, height: 0, country: "NZ", tz: "Pacific/Auckland" },
];
export const cityById = (id) => CITIES.find((city) => city.id === id) ?? CITIES[0];

// A city abroad carries its country and its clock; a city in Israel neither.
export const isAbroad = (city) => Boolean(city?.country);
const ISRAEL = "Asia/Jerusalem";
const zoneOf = (city) => city?.tz ?? ISRAEL;
const formats = new Map();
const formatIn = (zone, clock) => {
  const key = `${zone} ${clock}`;
  if (!formats.has(key)) {
    formats.set(key, clock
      ? new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      : new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }));
  }
  return formats.get(key);
};

// Today in the city (Israel when none is given), whatever clock the reader's
// machine keeps.
export const todayIn = (city, now = Date.now()) => {
  const parts = Object.fromEntries(formatIn(zoneOf(city), false).formatToParts(now).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
};
export const israelToday = (now = Date.now()) => todayIn(null, now);

// "16:37" on the city's clock (Israel's when none is given). A time is shown to
// the minute, and rounded the careful way: up for one that something may only
// be done after (`roundUp`), down for one it must be done by. A time that does
// not come tonight is "—".
const toMinute = (at, roundUp) => (roundUp ? Math.ceil(at / MINUTE) : Math.floor(at / MINUTE)) * MINUTE;
export const formatZman = (at, roundUp = false, city = null) =>
  at == null ? "—" : formatIn(zoneOf(city), true).format(toMinute(at, roundUp));

// The times on the synagogue's wall at the instant `now`: today's, and `next`,
// the nearest still to come — once today's have all passed, tomorrow's first.
// A time comes at the minute shown for it, so the wall and a clock beside it
// agree; `soon` is the minute before that.
export const wallTimes = (now, city, method) => {
  const today = todayIn(city, now);
  const zmanim = zmanimFor(today, city, method);
  const shownAt = (z) => toMinute(z.at, z.roundUp);
  const ofToday = zmanim.find((z) => z.at != null && shownAt(z) > now);
  const next = ofToday ?? zmanimFor(addDays(today, 1), city, method).find((z) => z.at != null);
  return { iso: today, zmanim, next, isTomorrow: !ofToday, soon: shownAt(next) - now <= MINUTE };
};

// From a height the horizon is lower, by the angle between the level and the
// line that grazes the earth.
const EARTH_RADIUS_KM = 6356.9;
const dipOf = (metres) => (Math.acos(EARTH_RADIUS_KM / (EARTH_RADIUS_KM + metres / 1000)) * 180) / Math.PI;
const horizonOf = (city) => HORIZON + dipOf(city.height);

// How many minutes before sunset Shabbat and yom tov candles are lit.
export const candleMinutes = (city, method) => {
  if (!byLuach(method)) return city.candles;
  return city.id === "jerusalem" ? 40 : 20;
};

const sunrise = (iso, city) => sunCrossing(iso, city, horizonOf(city), true);
export const sunset = (iso, city) => sunCrossing(iso, city, horizonOf(city), false);

// Everything about the day `iso` that depends on the method.
const reckon = (iso, city, method) => {
  const rise = sunrise(iso, city);
  const set = sunset(iso, city);
  const hour = (set - rise) / 12; // the Gra's seasonal hour
  const at = (hours) => rise + hours * hour;
  // The middle of the night that follows the day: half-way from its sunset to
  // the next sunrise. (Midday is the same of the day itself, its sixth hour.)
  const midnight = (set + sunrise(addDays(iso, 1), city)) / 2;
  const minchaGedola = at(6) + Math.max(30 * MINUTE, hour / 2);
  const common = { rise, set, at, midnight, minchaGedola };

  if (byLuach(method)) {
    const minute = hour / 60;
    const alot72 = rise - 72 * minute;
    const rabbenuTam = set + 72 * minute;
    const tzeit = set + 13.5 * minute;
    return {
      ...common,
      alot90: rise - 90 * minute,
      alot72,
      misheyakir: rise - 66 * minute,
      magenAvraham: [alot72, rabbenuTam],
      plag: tzeit - 1.25 * hour,
      tzeit,
      rabbenuTam,
      fastBegins: alot72,
      fastEnds: set + 20 * MINUTE,
      restEnds: set + 30 * MINUTE,
    };
  }
  const alot72 = sunCrossing(iso, city, 16.1, true);
  const alot90 = sunCrossing(iso, city, 19.75, true);
  const tzeit = sunCrossing(iso, city, 7.083, false);
  return {
    ...common,
    alot90,
    alot72,
    misheyakir: sunCrossing(iso, city, 11.5, true),
    magenAvraham: [alot90, sunCrossing(iso, city, 19.75, false)], // either may be null
    plag: at(10.75),
    tzeit,
    rabbenuTam: set + 72 * MINUTE,
    fastBegins: alot90,
    fastEnds: tzeit,
    restEnds: sunCrossing(iso, city, 8.5, false),
  };
};

// The day's times in order: [{ id, at, roundUp }].
export const zmanimFor = (iso, city, method) => {
  const day = reckon(iso, city, method);
  const [mgaFrom, mgaTo] = day.magenAvraham;
  const magenAvraham = (hours) => (mgaFrom == null || mgaTo == null ? null : mgaFrom + (hours * (mgaTo - mgaFrom)) / 12);
  return [
    { id: "alot90", at: day.alot90 },
    { id: "alot72", at: day.alot72 },
    { id: "misheyakir", at: day.misheyakir, roundUp: true },
    { id: "sunrise", at: day.rise, roundUp: true },
    { id: "shemaMga", at: magenAvraham(3) },
    { id: "shemaGra", at: day.at(3) },
    { id: "tefilaMga", at: magenAvraham(4) },
    { id: "tefilaGra", at: day.at(4) },
    { id: "chatzot", at: day.at(6) },
    { id: "minchaGedola", at: day.minchaGedola, roundUp: true },
    { id: "minchaKetana", at: day.at(9.5), roundUp: true },
    { id: "plag", at: day.plag, roundUp: true },
    { id: "sunset", at: day.set },
    { id: "tzeit", at: day.tzeit, roundUp: true },
    { id: "rabbenuTam", at: day.rabbenuTam, roundUp: true },
    { id: "chatzotLayla", at: day.midnight },
  ];
};

const isRest = (iso, city) => isShabbat(iso) || isYomTov(iso, isAbroad(city));

// What begins or ends on `iso`: [{ id, at, roundUp }], in order. `byDawn` marks
// a fast that begins at dawn rather than the evening before.
//   candles       Shabbat or yom tov comes in, before sunset
//   candlesNight  yom tov that follows Shabbat or another holy day: its candles
//                 are lit only once that one has gone out, from a flame
//                 already burning
//   restEnds, restEndsRabbenuTam
//   fastBegins, fastEnds — but Yom Kippur's fast is the day's own entry and exit
export const boundariesOn = (iso, city, method) => {
  const tomorrow = addDays(iso, 1);
  const rest = isRest(iso, city);
  const restTomorrow = isRest(tomorrow, city);
  // The fast of a day, if any: no day has two.
  const fastOf = (d) => holidaysOn(d, isAbroad(city)).find((h) => h.kind === "fast")?.code;
  const fast = fastOf(iso);
  const day = reckon(iso, city, method);
  const list = [];
  // 9 Av begins the evening before; the others at dawn.
  if (fast && fast !== "tishaBAv") list.push({ id: "fastBegins", at: day.fastBegins, byDawn: true });
  // 10 Tevet can fall on a Friday; it still ends at nightfall, after Shabbat
  // has come in.
  if (fast) list.push({ id: "fastEnds", at: day.fastEnds, roundUp: true });
  if (fastOf(tomorrow) === "tishaBAv") list.push({ id: "fastBegins", at: day.set });

  if (restTomorrow && (!rest || isShabbat(tomorrow))) {
    // With its minutes, so the note beside the time says the rule that set it.
    const minutes = candleMinutes(city, method);
    list.push({ id: "candles", at: day.set - minutes * MINUTE, minutes });
  } else if (restTomorrow) {
    list.push({ id: "candlesNight", at: day.restEnds, roundUp: true });
  } else if (rest) {
    list.push({ id: "restEnds", at: day.restEnds, roundUp: true });
    list.push({ id: "restEndsRabbenuTam", at: day.rabbenuTam, roundUp: true });
  }
  // A fast's dawn that does not come (null) is listed first.
  return list.sort((a, b) => (a.at ?? -Infinity) - (b.at ?? -Infinity) || 0);
};

// The Shabbat of the week `iso` is in (itself, on Shabbat): when it comes in,
// when it goes out, and when by Rabbenu Tam. Next to a holiday it is the whole
// stretch of holy days: in on the eve of the first, out at the end of the last.
export const shabbatOf = (iso, city, method) => {
  const shabbat = shabbatOnOrAfter(iso);
  let eve = addDays(shabbat, -1);
  while (isRest(eve, city)) eve = addDays(eve, -1);
  let last = shabbat;
  while (isRest(addDays(last, 1), city)) last = addDays(last, 1);
  const timeOf = (day, id) => boundariesOn(day, city, method).find((b) => b.id === id);
  return {
    shabbat,
    eve,
    last,
    begins: timeOf(eve, "candles"),
    ends: timeOf(last, "restEnds"),
    endsRabbenuTam: timeOf(last, "restEndsRabbenuTam"),
  };
};
