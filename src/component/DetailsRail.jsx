import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useReducedMotion } from "../lib/useReducedMotion";

/** Shared, keyboard-accessible cast and still-image rail. */
export default function DetailsRail({ title, label = title, children, variant = "cast" }) {
  const trackRef = useRef(null);
  const headingId = useId();
  const trackId = useId();
  const reduced = useReducedMotion();
  const [edges, setEdges] = useState({ start: true, end: true });
  const updateEdges = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setEdges({ start: track.scrollLeft <= 4, end: track.scrollLeft + track.clientWidth >= track.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    updateEdges();
    track.addEventListener("scroll", updateEdges, { passive: true });
    const observer = new ResizeObserver(updateEdges);
    observer.observe(track);
    return () => { track.removeEventListener("scroll", updateEdges); observer.disconnect(); };
  }, [updateEdges, children]);

  const scroll = (direction) => {
    const track = trackRef.current;
    const item = track.firstElementChild;
    const step = (item?.getBoundingClientRect().width || track.clientWidth) + parseFloat(getComputedStyle(track).gap || 0);
    const count = Math.max(1, Math.floor(track.clientWidth / step));
    track.scrollBy({ left: direction * count * step, behavior: reduced ? "instant" : "smooth" });
  };
  const onKeyDown = (event) => {
    if (event.target !== event.currentTarget) return;
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (event.key.startsWith("Arrow")) scroll(event.key === "ArrowLeft" ? -1 : 1);
    else trackRef.current.scrollTo({ left: event.key === "Home" ? 0 : trackRef.current.scrollWidth, behavior: reduced ? "instant" : "smooth" });
  };

  return (
    <section className="details-section" aria-labelledby={headingId}>
      <div className="details-section-heading">
        <h2 id={headingId} className="home-section-heading">{title}</h2>
        <div className="flex gap-2" role="group" aria-label={`${title} navigation`}>
          <button type="button" className="details-rail-control" onClick={() => scroll(-1)} disabled={edges.start} aria-label={`Previous ${title.toLowerCase()}`} aria-controls={trackId}><ChevronLeft size={19} aria-hidden="true" /></button>
          <button type="button" className="details-rail-control" onClick={() => scroll(1)} disabled={edges.end} aria-label={`Next ${title.toLowerCase()}`} aria-controls={trackId}><ChevronRight size={19} aria-hidden="true" /></button>
        </div>
      </div>
      <div id={trackId} ref={trackRef} className={`details-track details-track-${variant} scrollbar-none`} role="region" aria-label={label} tabIndex={0} onKeyDown={onKeyDown}>{children}</div>
    </section>
  );
}
