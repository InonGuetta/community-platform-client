import { useEffect, useEffectEvent, useState } from "react";
import { wallTimes } from "../../../utilities/zmanim";

const stateOf = (now, city, method) => {
  const { iso, next, soon } = wallTimes(now, city, method);
  return `${iso} ${next.id} ${soon}`;
};

// What the synagogue display shows, always of the current day: it hangs on a
// wall. It looks at the clock every second, so a time gives way to the next as
// its minute begins, and draws again only when something would change.
export const useWallTimes = (city, method) => {
  const [now, setNow] = useState(() => Date.now());

  const tick = useEffectEvent(() => {
    const at = Date.now();
    if (stateOf(at, city, method) !== stateOf(now, city, method)) setNow(at);
  });
  useEffect(() => {
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  return wallTimes(now, city, method);
};
