import { useEffect, useState } from "react";

/** Scroll changes the navbar surface, never its geometry or available links. */
export function useNavScrolled() {
  const [scrolled, setScrolled] = useState(() => window.scrollY > 24);
  useEffect(() => {
    let frame = null;
    const sync = () => {
      frame = null;
      const y = window.scrollY;
      // A small dead zone prevents trackpad jitter around the threshold.
      setScrolled((previous) => y > 24 ? true : y <= 8 ? false : previous);
    };
    const onScroll = () => {
      if (frame === null) frame = requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pageshow", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pageshow", onScroll);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, []);
  return scrolled;
}
