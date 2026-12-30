// A course's name as a heading or a list shows it: "הלכות שבת" → "קורס הלכות
// שבת" (the owner, 2026-12-30). For the screen only — the stored title stays as
// it was written, and forms, files and searches use that.
//
// A title that already says it is a course is left alone: in Hebrew and Yiddish
// the word comes first; in the other languages it may stand anywhere.
const SAYS_COURSE = /^\s*ה?קורס(?![\u05D0-\u05EA])|\b(course|cours|curso)\b/i;

// `t` from useTranslation, so the words change with the language.
export const courseName = (t, title) =>
  !title?.trim() || SAYS_COURSE.test(title) ? title ?? "" : t("courses:named", { title });
