// Finding a name by typing part of it.
//
// Every word typed has to be in the name, in any order, so "אליהו מאיר" finds
// "הרב מאיר אליהו". What people leave out when they type does not count: case,
// vowel points and accents, and geresh or quote marks ("הרצל" finds "הרצ״ל").

const fold = (text) =>
  (text || "")
    .normalize("NFD")
    .replace(/[\p{M}'"`´׳״‘’“”]/gu, "")
    .replace(/[\p{P}\s]+/gu, " ")
    .toLowerCase()
    .trim();

export const nameMatches = (name, typed) => {
  const folded = fold(name);
  return fold(typed).split(" ").every((word) => folded.includes(word));
};
