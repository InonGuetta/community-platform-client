// A class list as people paste it — from a mail, a spreadsheet, a message — into
// the entries the server looks up: an address where there is one, otherwise the
// name. One to a line, or several split by commas or semicolons; numbering and
// quotes around a name are dropped, and nobody is asked about twice.
const EMAIL = /[^\s<>,;"'()]+@[^\s<>,;"'()]+\.[^\s<>,;"'()]+/g;

// Mirrors MAX_PEOPLE_LIST in the server's lib/validate.js, which refuses more.
export const MAX_PEOPLE = 200;

const cleanName = (text) =>
  text.replace(/^\s*(\d+[.)]|[-•*])\s*/, "").replace(/^["'\s]+|["'\s]+$/g, "").replace(/\s+/g, " ");

export const parsePeople = (text) => {
  const entries = text.split(/[\r\n]+/).flatMap((line) => line.match(EMAIL) ?? line.split(/[,;\t]/).map(cleanName));
  const seen = new Set();
  return entries.filter((entry) => {
    const key = entry.toLowerCase();
    if (!entry || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};
