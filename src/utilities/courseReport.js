import { csvCell, isoDate } from "./rosterCsv";
import i18n from "../i18n/i18n";

// The lecturer's report (PRD CRS-4) as a spreadsheet: one row per student, one
// column per recording in track order, and the totals a lecturer sorts by.
// The cells are words, not symbols, so the file reads the same in Excel as on
// the page.

// "נתקעו" (PRD CRS-10): two weeks without listening, with something left to hear.
export const STUCK_AFTER_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;
const isOld = (when, now) => !when || now - new Date(when).getTime() > STUCK_AFTER_DAYS * DAY_MS;

/**
 * Whether a student stopped: nothing heard for two weeks — or since they
 * joined, for one who never began — while a recording that has itself been
 * there for two weeks waits unfinished. Somebody who finished everything, or
 * whose only unheard lesson went up yesterday, is not behind; nor is a
 * deactivated account. Drafts do not count: a student cannot hear one.
 */
export const isStuck = (student, lessons, now = Date.now()) =>
  student.is_active !== false &&
  isOld(student.lastActivity ?? student.enrolled_at, now) &&
  lessons.some((l) => l.is_published !== false && isOld(l.created_at, now) && student.cells?.[l.id]?.status !== "done");

const statusWord = (status) =>
  ({ done: i18n.t("format:csv.statusDone"), started: i18n.t("format:csv.statusStarted") })[status] ?? "";

export const reportFileName = (courseTitle) => {
  const base = i18n.t("format:csv.progressFile", { course: courseTitle || "" }).replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, " ").trim();
  return `${base.replace(/ -$/, "") || i18n.t("format:csv.progress")}.csv`;
};

export const reportCsv = (report) => {
  const lessons = report?.lessons ?? [];
  const header = [...["name", "email", "completed", "started", "lastActivity"].map((key) => i18n.t(`format:csv.${key}`)), ...lessons.map((l, i) => `${i + 1}. ${l.title}`)];
  const rows = (report?.students ?? []).map((s) => [
    s.display_name || "",
    s.email || "",
    `${s.completed}/${lessons.length}`,
    s.started,
    isoDate(s.lastActivity),
    ...lessons.map((l) => statusWord(s.cells?.[l.id]?.status)),
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
};
