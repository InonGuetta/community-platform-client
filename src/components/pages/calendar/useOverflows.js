import { useLayoutEffect, useRef, useState } from "react";

// Whether `content` is taller than the `frame` it is shown in, kept true as the
// screen turns, the window changes and the fonts arrive.
export const useOverflows = () => {
  const frame = useRef(null);
  const content = useRef(null);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const measure = () => setOverflows(content.current.offsetHeight > frame.current.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(frame.current);
    observer.observe(content.current);
    return () => observer.disconnect();
  }, []);

  return { frame, content, overflows };
};
