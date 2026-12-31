// A lecture (PRD LIVE-9): a session of the "webinar" type, in which only the
// lecturer is seen and heard, and whoever wants to speak raises a hand. The
// server says who is on the stage (STAGE_STATE — its sockets/lectureStages.js);
// what follows from it for this browser is here. Rules only.

export const NO_STAGE = { hosts: [], speakers: [], hands: [], full: false };

/**
 * Whom this browser calls, when there is no media server. A lecturer is
 * connected to everyone; a listener to the lecturer alone — one connection,
 * however many people came. The lecturer is the one who calls, so the two
 * never call at once; of the same lecturer's two devices, the first to come.
 * @param {{ me: string, hosts: string[], people: string[] }} args  socket ids
 */
export const peopleToCall = ({ me, hosts, people }) => {
  const mine = hosts.indexOf(me);
  if (mine < 0) return [];
  return people.filter((id) => id !== me && (!hosts.includes(id) || hosts.indexOf(id) > mine));
};

/** @returns {"host" | "speaker" | "waiting" | "listener"} */
export const placeOf = ({ hosts, speakers, hands }, id) => {
  if (hosts.includes(id)) return "host";
  if (speakers.some((speaker) => speaker.socketId === id)) return "speaker";
  return hands.includes(id) ? "waiting" : "listener";
};

/** The speakers whose voice this browser passes on: those it gave the floor to. */
export const voicesToPassOn = ({ speakers }, me) =>
  speakers.filter((speaker) => speaker.by === me).map((speaker) => speaker.socketId);
