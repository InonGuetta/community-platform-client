// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import i18n, { changeLanguage } from "../../../i18n/i18n";
import { buildTheme } from "../../../theme/theme";
import { holidaysOn } from "../../../utilities/jewishHolidays";
import { PARASHOT } from "../../../utilities/parasha";
import { dailyStudyOn } from "../../../utilities/dailyStudy";
import { addDays } from "../../../utilities/hebrewCalendar";
import CalendarPage from "./CalendarPage";
import { readingLabel } from "./studyText";
import { monthEvents } from "./useCalendarPageController";

// The calendar page on a fixed day: Sunday, 10 Tevet 5787 (a fast), 2026-12-20,
// ten in the morning in Israel. Only the clock is faked; every date and time on
// the page is computed as it is for a reader.

const at = (iso) => vi.setSystemTime(new Date(iso));

const renderPage = () => render(<ThemeProvider theme={buildTheme("light")}><CalendarPage /></ThemeProvider>);

const row = (listName, text) => within(screen.getByRole("list", { name: listName })).getByText(text).closest("li");
const cell = (name) => screen.getByRole("button", { name });

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2026-12-20T10:00:00+02:00");
});
afterEach(() => vi.useRealTimers());

describe("the calendar page", () => {
  it("opens on today: both dates, the fast, this week's Shabbat and the next time of day", () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "י׳ בטבת תשפ״ז" })).toBeInTheDocument();
    expect(screen.queryByText(/אחרי השקיעה: אור/)).toBeNull();

    const shabbat = screen.getByRole("heading", { name: "זמני השבת · פרשת ויחי" }).closest("section");
    expect(within(shabbat).getByText("כניסת השבת").closest("li")).toHaveTextContent("16:06");
    expect(within(shabbat).getByText("צאת השבת").closest("li")).toHaveTextContent("17:22");
    expect(within(shabbat).getByText("צאת השבת לפי רבנו תם").closest("li")).toHaveTextContent("18:00");

    expect(row("כניסה ויציאה", "סוף הצום")).toHaveTextContent("17:12");
    expect(row("כניסה ויציאה", "תחילת הצום")).toHaveTextContent("04:58");
    expect(row("כניסה ויציאה", "מעלות השחר, כשהשמש 19.75° מתחת לאופק")).toHaveTextContent("04:58");
    // Dawn by both opinions, in degrees until another method is chosen.
    expect(screen.getByRole("combobox", { name: "שיטת חישוב" })).toHaveTextContent("לוח ארץ ישראל (מעלות שמש)");
    expect(row("זמני היום", "השמש 19.75° מתחת לאופק, כנגד 90 דקות")).toHaveTextContent("04:58");
    expect(row("זמני היום", "השמש 16.1° מתחת לאופק, כנגד 72 דקות")).toHaveTextContent("05:16");
    expect(row("זמני היום", "חצות היום")).toHaveTextContent("11:36");
    expect(row("זמני היום", "חצות הלילה")).toHaveTextContent("23:36");
    expect(row("זמני היום", "הבא")).toHaveTextContent("חצות היום");
  });

  it("after sunset says whose evening it is", () => {
    at("2026-12-20T18:00:00+02:00");
    renderPage();
    expect(screen.getByText("אחרי השקיעה: אור ל־י״א בטבת תשפ״ז")).toBeInTheDocument();
  });

  it("moves on by itself past midnight", () => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    at("2026-12-20T23:59:50+02:00");
    renderPage();
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(screen.getByRole("heading", { level: 1, name: "י״א בטבת תשפ״ז" })).toBeInTheDocument();
  });

  it("a day carries both dates and what falls on it, and choosing it shows its times", async () => {
    const user = userEvent.setup();
    renderPage();
    expect(cell(/^י׳ בטבת תשפ״ז, .*צום עשרה בטבת/)).toHaveAttribute("aria-current", "date");

    await user.click(cell(/^ט״ז בטבת תשפ״ז/));
    expect(screen.getByRole("heading", { level: 2, name: "ט״ז בטבת תשפ״ז" })).toBeInTheDocument();
    expect(row("כניסה ויציאה", "צאת השבת או החג")).toHaveTextContent("17:22");
    expect(cell(/^ט״ז בטבת תשפ״ז, .*פרשת ויחי/)).toHaveTextContent("ויחי");
    expect(screen.getByText("פרשת ויחי")).toBeInTheDocument();
    // Another day has no "next" time.
    expect(screen.queryByText("הבא")).toBeNull();
  });

  it("is laid out by Hebrew months on request, remembers it, and says what it spans", async () => {
    const user = userEvent.setup();
    renderPage();
    expect(screen.getByText("כסלו – טבת תשפ״ז")).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "עברי" }));
    expect(screen.getByRole("grid", { name: "טבת תשפ״ז" })).toBeInTheDocument();
    expect(screen.getByText("דצמבר 2026 – ינואר 2027")).toBeInTheDocument();
    expect(localStorage.getItem("datePickerCalendar")).toBe("hebrew");
  });

  it("walks the months, lists their holidays, and comes back to today", async () => {
    const user = userEvent.setup();
    at("2027-03-20T10:00:00+02:00");
    renderPage();
    await user.click(screen.getByRole("button", { name: "חודש הבא" }));
    const events = screen.getByRole("list", { name: "מועדי החודש" });
    expect(within(events).getAllByText("חול המועד פסח")).toHaveLength(1);
    await user.click(within(events).getByRole("button", { name: /^פסח/ }));
    expect(screen.getByRole("heading", { level: 2, name: "ט״ו בניסן תשפ״ז" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "היום" }));
    expect(screen.getByRole("grid", { name: "מרץ 2027" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "י״א באדר ב׳ תשפ״ז" })).toBeInTheDocument();
  });

  it("stops where the browser's Hebrew calendar stops being right", async () => {
    at("2045-08-20T10:00:00+03:00");
    renderPage();
    expect(screen.getByRole("button", { name: "חודש הבא" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "שנה הבאה" })).toBeDisabled();
  });

  it("computes for the chosen city, and remembers it", async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage();
    await user.click(screen.getByRole("combobox", { name: "עיר" }));
    await user.click(screen.getByRole("option", { name: "חיפה" }));
    expect(screen.getAllByText("הדלקת נרות 30 דקות לפני השקיעה").length).toBeGreaterThan(0);
    unmount();
    renderPage();
    expect(screen.getByRole("combobox", { name: "עיר" })).toHaveValue("חיפה");
  });

  it("finds a city by part of its name, however it is spelled", async () => {
    const user = userEvent.setup();
    renderPage();
    const field = screen.getByRole("combobox", { name: "עיר" });
    await user.clear(field);
    await user.type(field, "קרית ש");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["קריית שמונה"]);
    await user.keyboard("{Enter}");
    expect(field).toHaveValue("קריית שמונה");
    expect(localStorage.getItem("zmanimCity")).toBe("kiryatShmona");
  });

  it("abroad: the city's own clock and date, its second day of yom tov, grouped by country", async () => {
    // Erev Pesach 5787, noon in London.
    at("2027-04-21T12:00:00+01:00");
    const user = userEvent.setup();
    renderPage();
    const field = screen.getByRole("combobox", { name: "עיר" });
    await user.clear(field);
    await user.type(field, "בריטניה");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["גייטסהד", "לונדון", "מנצ׳סטר"]);
    await user.click(screen.getByRole("option", { name: "לונדון" }));

    expect(row("כניסה ויציאה", "הדלקת נרות")).toHaveTextContent("19:48");
    expect(row("כניסה ויציאה", "הדלקת נרות")).toHaveTextContent("הדלקת נרות 18 דקות לפני השקיעה");
    expect(screen.getAllByText("פסח, יום טוב שני").length).toBeGreaterThan(0);
    expect(screen.getAllByText("אחרון של פסח").length).toBeGreaterThan(0);
    expect(screen.getByText("בחוץ לארץ: שני ימים טובים, ופרשת השבוע כפי שקוראים בחוץ לארץ.")).toBeInTheDocument();
    expect(screen.getByText(/ומוצגים בשעון המקומי של העיר/)).toBeInTheDocument();
  });

  it("a northern summer night: no dawn, and a word to ask a rabbi", async () => {
    at("2026-06-21T12:00:00+01:00");
    localStorage.setItem("zmanimCity", "london");
    renderPage();
    const dawn = within(screen.getByRole("list", { name: "זמני היום" })).getAllByText("עלות השחר").map((n) => n.closest("li"));
    for (const li of dawn) {
      expect(li).toHaveTextContent("—");
      expect(li).toHaveTextContent("בלילה הזה השמש אינה יורדת עד כדי כך מתחת לאופק");
    }
  });

  it("follows לוח אור החיים when it is chosen, says how each time is reckoned, and remembers it", async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage();
    await user.click(screen.getByRole("combobox", { name: "שיטת חישוב" }));
    await user.click(screen.getByRole("option", { name: "לוח אור החיים (פסקי הגר״ע יוסף)" }));
    // The luach's own table for the day: 05:28, 05:33, 06:29, 16:44, 16:55,
    // 17:45 — the same but where it rounds to the nearest minute and this
    // page the careful way.
    expect(row("זמני היום", "72 דקות זמניות לפני הנץ, עשירית היום")).toHaveTextContent("05:27");
    expect(row("זמני היום", "66 דקות זמניות לפני הנץ")).toHaveTextContent("05:33");
    expect(row("זמני היום", "הנץ החמה")).toHaveTextContent("06:30");
    expect(row("זמני היום", "שקיעת החמה")).toHaveTextContent("16:44");
    expect(row("זמני היום", "13.5 דקות זמניות אחרי השקיעה")).toHaveTextContent("16:56");
    expect(row("זמני היום", "צאת הכוכבים לפי רבנו תם")).toHaveTextContent("17:46");
    expect(row("זמני היום", "שעה ורבע זמניות לפני צאת הכוכבים")).toHaveTextContent("15:52");
    expect(row("זמני היום", "חצי שעה זמנית אחרי חצות, ולא פחות מ־30 דקות")).toHaveTextContent("12:07");
    expect(within(screen.getByRole("list", { name: "זמני היום" })).getAllByText("לפי גובה העיר")).toHaveLength(2);
    // The fast, from dawn to 20 minutes after sunset (the luach: 05:28–17:04).
    expect(row("כניסה ויציאה", "מעלות השחר, 72 דקות זמניות לפני הנץ")).toHaveTextContent("05:27");
    expect(row("כניסה ויציאה", "20 דקות אחרי השקיעה")).toHaveTextContent("17:05");
    // This week's Shabbat (the luach: 16:07, 17:17, 17:49).
    const shabbat = screen.getByRole("heading", { name: "זמני השבת · פרשת ויחי" }).closest("section");
    expect(within(shabbat).getByText("כניסת השבת").closest("li")).toHaveTextContent("16:06");
    expect(within(shabbat).getByText("30 דקות אחרי השקיעה").closest("li")).toHaveTextContent("17:18");
    expect(within(shabbat).getByText("72 דקות זמניות אחרי השקיעה").closest("li")).toHaveTextContent("17:49");
    expect(screen.getByText(/לפי שיטת לוח אור החיים, על פי פסקי הגר״ע יוסף/)).toBeInTheDocument();

    expect(localStorage.getItem("zmanimMethod")).toBe("zmaniyot");
    unmount();
    renderPage();
    expect(screen.getByRole("combobox", { name: "שיטת חישוב" })).toHaveTextContent("לוח אור החיים (פסקי הגר״ע יוסף)");
  });

  it("shows what is learned on the chosen day, and follows the language", async () => {
    const user = userEvent.setup();
    at("2026-12-27T10:00:00+02:00");
    renderPage();
    expect(row("הלימוד היומי", "הדף היומי")).toHaveTextContent("תמורה, דף ז׳");
    expect(row("הלימוד היומי", "הדף היומי בהלכה")).toHaveTextContent("סימן תנ״ב סעיף ב׳");
    expect(row("הלימוד היומי", "רמב״ם יומי, שלושה פרקים")).toHaveTextContent("הלכות עדות, פרקים כ׳\u2060–\u2060כ״ב");
    expect(row("הלימוד היומי", "תהילים יומי")).toHaveTextContent("פרקים פ״ג\u2060–\u2060פ״ז");

    // The programs the owner chose, and no others.
    expect(within(screen.getByRole("list", { name: "הלימוד היומי" })).getAllByRole("listitem")).toHaveLength(6);

    await user.click(cell(/^י״ח בטבת תשפ״ז/));
    expect(row("הלימוד היומי", "הדף היומי")).toHaveTextContent("תמורה, דף ח׳");
    await act(() => changeLanguage("en"));
    expect(row("Daily learning", "Daf Yomi")).toHaveTextContent("Temurah 8");
    await act(() => changeLanguage("he"));
  });

  it("is worded in the interface's language, dates and all", async () => {
    renderPage();
    await act(() => changeLanguage("en"));
    expect(screen.getByRole("heading", { level: 1, name: "10 Tevet 5787" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Shabbat times · Parashat Vayechi" })).toBeInTheDocument();
    expect(cell(/^10 Tevet 5787, .*December.*Fast of 10 Tevet/)).toBeInTheDocument();
  });
});

describe("the synagogue display", () => {
  // jsdom has no Fullscreen API: a stand-in that says what the browser would.
  let element = null;
  const setElement = (next) => { element = next; document.dispatchEvent(new Event("fullscreenchange")); };
  const offerFullscreen = (enabled) => {
    Object.defineProperty(document, "fullscreenEnabled", { configurable: true, value: enabled });
    Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => element });
    document.documentElement.requestFullscreen = vi.fn(async () => setElement(document.documentElement));
    document.exitFullscreen = vi.fn(async () => setElement(null));
  };
  afterEach(() => {
    element = null;
    for (const key of ["fullscreenEnabled", "fullscreenElement", "exitFullscreen"]) delete document[key];
    delete document.documentElement.requestFullscreen;
  });

  const open = async (user, choice = "תצוגת בית כנסת רגיל") => {
    await user.click(screen.getByRole("button", { name: "תצוגת בית כנסת" }));
    await user.click(await screen.findByRole("menuitem", { name: choice }));
    return screen.getByRole("dialog", { name: /^זמני היום/ });
  };
  const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  it("shows today's times alone, whichever day is chosen, and its button leaves the full screen", async () => {
    offerFullscreen(true);
    const user = userEvent.setup();
    renderPage();
    await user.click(cell(/^ט״ז בטבת תשפ״ז/));
    const dialog = await open(user);
    expect(document.documentElement.requestFullscreen).toHaveBeenCalledOnce();
    expect(dialog).toHaveTextContent("י׳ בטבת תשפ״ז");
    // The nearest time stands above the list, and not in it as well.
    const nearest = within(dialog).getByRole("heading", { name: "חצות היום" }).closest("[aria-current=time]");
    expect(nearest).toHaveTextContent(/^הזמן הקרובחצות היום.*11:36$/);
    expect(within(within(dialog).getByRole("list", { name: "זמני היום" })).queryByText("חצות היום")).toBeNull();
    expect(within(dialog).queryByText("הדף היומי")).toBeNull();

    await user.click(within(dialog).getByRole("button", { name: "יציאה מהתצוגה" }));
    await closed();
    expect(document.exitFullscreen).toHaveBeenCalledOnce();
  });

  it("its nearest time blinks in the minute before it, name and not hour, then gives way", async () => {
    offerFullscreen(false);
    at("2026-12-20T11:34:58+02:00");
    renderPage();
    const dialog = await open(userEvent.setup());
    const name = (text) => within(dialog).getByRole("heading", { name: text });
    expect(name("חצות היום")).not.toHaveAttribute("data-soon");
    at("2026-12-20T11:35:00+02:00");
    await waitFor(() => expect(name("חצות היום")).toHaveAttribute("data-soon"), { timeout: 3000 });
    expect(getComputedStyle(name("חצות היום")).animation).toContain("zman-blink");
    expect(getComputedStyle(within(dialog).getByText("11:36")).animation).not.toContain("zman-blink");
    at("2026-12-20T11:36:00+02:00");
    await waitFor(() => expect(name("מנחה גדולה")).toBeInTheDocument(), { timeout: 3000 });
    expect(within(within(dialog).getByRole("list", { name: "זמני היום" })).getByText("חצות היום")).toBeInTheDocument();
  });

  // Drawn twice when it rolls, so its end runs into its beginning; read out once.
  it.each([
    ["a small screen rolls", 400, "תצוגת בית כנסת רגיל", 900, 2],
    ["a large one stands still", 1920, "תצוגת בית כנסת רגיל", 900, 1],
    ["a large one rolls when that is asked for", 1920, "תצוגת בית כנסת נגלל", 900, 2],
    ["a rolling one stands still when it all fits", 1920, "תצוגת בית כנסת נגלל", 500, 1],
  ])("%s", async (_, px, choice, listHeight, drawn) => {
    offerFullscreen(false);
    // jsdom lays nothing out: a room of 500 pixels, and a list as tall as said.
    const heights = [
      vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(500),
      vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(listHeight),
    ];
    const before = window.matchMedia;
    window.matchMedia = (query) => ({ matches: px >= Number(/min-width:\s*(\d+)/.exec(query)?.[1] ?? Infinity), addEventListener() {}, removeEventListener() {} });
    try {
      renderPage();
      const dialog = await open(userEvent.setup(), choice);
      expect(dialog.querySelectorAll("ul")).toHaveLength(drawn);
      expect(within(dialog).getAllByRole("list")).toHaveLength(1);
    } finally {
      window.matchMedia = before;
      heights.forEach((h) => h.mockRestore());
    }
  });

  it("closes when the browser's own Esc ends the full screen", async () => {
    offerFullscreen(true);
    const user = userEvent.setup();
    renderPage();
    await open(user);
    act(() => setElement(null));
    await closed();
  });

  it("covers the page where there is no full screen, and Esc closes it", async () => {
    offerFullscreen(false);
    const user = userEvent.setup();
    renderPage();
    await open(user);
    expect(document.documentElement.requestFullscreen).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    await closed();
  });
});

describe("the daily study", () => {
  it("every reading of ten years is worded, with no key or variable left showing", () => {
    const t = i18n.getFixedT("he", "study");
    for (let iso = "2020-01-01"; iso < "2030-01-01"; iso = addDays(iso, 1)) {
      for (const { id, reading } of dailyStudyOn(iso)) {
        const label = readingLabel(t, reading);
        if (/[a-z{}]|undefined|NaN/i.test(label)) throw new Error(`${iso} ${id}: ${label}`);
      }
    }
  });
});

describe("the month's holidays", () => {
  it("every portion has a name", () => {
    for (const id of PARASHOT) expect(i18n.exists(`calendar:parashot.${id}`, { lng: "he" }), id).toBe(true);
  });

  it("every code has a name", () => {
    const codes = new Set();
    for (let day = new Date(2026, 0, 1, 12); day.getFullYear() < 2028; day.setDate(day.getDate() + 1)) {
      const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
      for (const { code } of holidaysOn(iso)) codes.add(code);
    }
    expect(codes.size).toBeGreaterThan(30);
    for (const code of codes) expect(i18n.exists(`calendar:holidays.${code}`, { lng: "he" }), code).toBe(true);
  });

  it("days in a row are one entry", () => {
    const days = ["2026-12-05", "2026-12-06", "2026-12-07"].map((iso) => ({ iso, holidays: holidaysOn(iso) }));
    expect(monthEvents(days)).toEqual([{ code: "chanukah", kind: "holiday", from: "2026-12-05", to: "2026-12-07" }]);
  });
});
