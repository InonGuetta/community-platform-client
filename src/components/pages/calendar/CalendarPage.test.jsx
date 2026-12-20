// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import i18n, { changeLanguage } from "../../../i18n/i18n";
import { buildTheme } from "../../../theme/theme";
import { holidaysOn } from "../../../utilities/jewishHolidays";
import { PARASHOT } from "../../../utilities/parasha";
import CalendarPage from "./CalendarPage";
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
    expect(within(shabbat).getByText("כניסת השבת").closest("li")).toHaveTextContent("16:01");
    expect(within(shabbat).getByText("צאת השבת").closest("li")).toHaveTextContent("17:22");
    expect(within(shabbat).getByText("צאת השבת לפי רבנו תם").closest("li")).toHaveTextContent("17:55");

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
    expect(screen.getByRole("combobox", { name: "עיר" })).toHaveTextContent("חיפה");
  });

  it("reckons dawn by seasonal minutes when that is chosen, and remembers it", async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage();
    await user.click(screen.getByRole("combobox", { name: "שיטת חישוב" }));
    await user.click(screen.getByRole("option", { name: "לוח אור החיים (דקות זמניות)" }));
    expect(row("זמני היום", "90 דקות זמניות לפני הנץ, שמינית היום")).toHaveTextContent("05:18");
    expect(row("זמני היום", "72 דקות זמניות לפני הנץ, עשירית היום")).toHaveTextContent("05:33");
    expect(within(screen.getByRole("list", { name: "זמני היום" })).getAllByText("היום מחושב מ־72 דקות זמניות לפני הנץ עד 72 דקות זמניות אחרי השקיעה")).toHaveLength(2);
    expect(row("כניסה ויציאה", "מעלות השחר, 90 דקות זמניות לפני הנץ")).toHaveTextContent("05:18");
    // The Gra's times do not move.
    expect(row("זמני היום", "סוף זמן קריאת שמע, הגר״א")).toHaveTextContent("09:05");
    expect(localStorage.getItem("zmanimMethod")).toBe("zmaniyot");
    unmount();
    renderPage();
    expect(screen.getByRole("combobox", { name: "שיטת חישוב" })).toHaveTextContent("לוח אור החיים (דקות זמניות)");
  });

  it("is worded in the interface's language, dates and all", async () => {
    renderPage();
    await act(() => changeLanguage("en"));
    expect(screen.getByRole("heading", { level: 1, name: "10 Tevet 5787" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Shabbat times · Parashat Vayechi" })).toBeInTheDocument();
    expect(cell(/^10 Tevet 5787, .*December.*Fast of 10 Tevet/)).toBeInTheDocument();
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
