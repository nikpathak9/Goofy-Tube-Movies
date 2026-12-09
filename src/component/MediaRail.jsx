import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import MediaCard from "./MediaCard";
import Reveal from "./Reveal";

/**
 * A horizontally scrolling row of poster cards.
 *
 * Consolidates four copy-pasted blocks from Homepage. Arrow state comes from
 * a real scroll listener, fixing the bug where the left arrow only appeared
 * after clicking right and neither arrow disabled at the ends of the track.
 *
 * Uses a ref rather than getElementById so multiple rails can't collide.
 */
const MediaRail = ({ title, subtitle, items, fallbackType, loading = false, href, linkLabel = "View all", className = "" }) => {
  const trackRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    // 8px slack absorbs sub-pixel rounding at either end of the track.
    setCanScrollLeft(scrollLeft > 8);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 8);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    updateScrollState();
    el.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);
    return () => {
      el.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [updateScrollState, items]);

  const scrollByPage = (direction) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: "smooth" });
  };

  if (!loading && !items?.length) return null;

  // Mask the trailing edge until the user scrolls, then both edges — so
  // content reads as continuing off-screen instead of stopping at a boundary.
  const maskClass = canScrollLeft
    ? canScrollRight
      ? "rail-mask"
      : ""
    : canScrollRight
      ? "rail-mask-start"
      : "";

  return (
    <section className={`group/rail relative py-5 ${className}`}>
      <Reveal className="mb-5 flex items-end justify-between gap-4 px-4 md:px-10">
        <div className="min-w-0"><h2 className="home-section-heading">{title}</h2>{subtitle && <p className="mt-1.5 text-caption text-muted sm:text-body">{subtitle}</p>}</div>
        {href && <Link to={href} className="home-section-link">{linkLabel}<ArrowRight size={15} className="shrink-0" aria-hidden="true" /></Link>}
      </Reveal>

      <div className="relative">
        {/* Arrows are conditionally rendered rather than using the `hidden`
            attribute, which `display: flex` silently overrides. */}
        {canScrollLeft && (
          <button
            onClick={() => scrollByPage(-1)}
            aria-label={`Scroll ${title} left`}
            className="absolute left-2 top-[38%] z-20 hidden h-11 w-11 -translate-y-1/2
                       items-center justify-center rounded-full border border-hairline
                       bg-base/80 text-ink backdrop-blur-md transition
                       duration-200 hover:scale-105 hover:bg-surface-2
                       focus-visible:opacity-100 group-hover/rail:opacity-100
                       md:flex"
          >
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
        )}

        <div
          ref={trackRef}
          data-media-layout
          className={`media-rail-track scrollbar-none flex gap-3 overflow-x-auto scroll-smooth
                      px-4 pb-2 md:gap-4 md:px-10 ${maskClass}`}
        >
          {loading
            ? Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="media-rail-item shrink-0">
                  <div className="skeleton aspect-[2/3] rounded-card" />
                </div>
              ))
            : items.map((item, i) => (
                // Stagger capped at 8 items: past that the last card in a
                // 20-item rail would wait most of a second to appear.
                <Reveal
                  key={`${item.media_type ?? fallbackType}-${item.id}`}
                  data-media-slot
                  delay={Math.min(i, 8) * 45}
                  className="media-rail-item shrink-0"
                >
                  <MediaCard
                    item={item}
                    fallbackType={fallbackType}
                    className="w-full"
                  />
                </Reveal>
              ))}
        </div>

        {canScrollRight && (
          <button
            onClick={() => scrollByPage(1)}
            aria-label={`Scroll ${title} right`}
            className="absolute right-2 top-[38%] z-20 hidden h-11 w-11 -translate-y-1/2
                       items-center justify-center rounded-full border border-hairline
                       bg-base/80 text-ink backdrop-blur-md transition
                       duration-200 hover:scale-105 hover:bg-surface-2
                       focus-visible:opacity-100 group-hover/rail:opacity-100
                       md:flex"
          >
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
};

export default MediaRail;
