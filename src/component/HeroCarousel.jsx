import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Info, Pause, Play, Star } from "lucide-react";
import { backdropUrl } from "../lib/images";
import { ratingOf, titleOf, yearOf } from "../lib/media";
import { useReducedMotion } from "../lib/useReducedMotion";
import { useTrailerKey } from "../lib/useTrailerKey";
import YouTubePreview from "./YouTubePreview";
import { advanceCarousel, heroHasInteraction } from "../lib/carousel";

const SLIDE_MS = 7000;
const PREVIEW_DELAY = 1400;

const HeroCarousel = ({ items = [], loading = false }) => {
  const movies = useMemo(() => items.filter((item) => item.backdrop_path).slice(0, 5), [items]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [tabHidden, setTabHidden] = useState(() => document.hidden);
  const [previewArmed, setPreviewArmed] = useState(false);
  const heroRef = useRef(null);
  const [heroInView, setHeroInView] = useState(false);
  const reduced = useReducedMotion();
  const [rotationOverride, setRotationOverride] = useState(null);
  const rotationEnabled = rotationOverride ?? !reduced;
  const navigate = useNavigate();
  const elapsedRef = useRef(0);
  const lastTimestampRef = useRef(null);

  useEffect(() => {
    elapsedRef.current = 0;
    lastTimestampRef.current = performance.now();
    setProgress(0);
    setActiveIndex(0);
  }, [movies]);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero || loading || !movies.length) return;
    if (typeof IntersectionObserver === "undefined") {
      setHeroInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setHeroInView(entry.isIntersecting && entry.intersectionRatio >= 0.2),
      { threshold: 0.2 }
    );
    observer.observe(hero);
    return () => observer.disconnect();
  }, [loading, movies.length]);

  useEffect(() => {
    const syncVisibility = () => {
      lastTimestampRef.current = performance.now();
      setTabHidden(document.hidden);
    };
    syncVisibility();
    window.addEventListener("pageshow", syncVisibility);
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      window.removeEventListener("pageshow", syncVisibility);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);

  // One clock owns both autoplay and progress for the component's lifetime.
  useEffect(() => {
    if (movies.length <= 1) return;
    let frame;
    let lastPaint = 0;
    lastTimestampRef.current = performance.now();
    const tick = (now) => {
      const previous = lastTimestampRef.current ?? now;
      const delta = Math.min(now - previous, 250);
      lastTimestampRef.current = now;
      const paused = !rotationEnabled || document.hidden || !heroInView || heroHasInteraction(heroRef.current, document.activeElement);
      const next = advanceCarousel(elapsedRef.current, delta, SLIDE_MS, paused);
      elapsedRef.current = next.elapsed;
      if (!paused) {
        if (next.advance) {
          setProgress(0);
          setActiveIndex((index) => (index + 1) % movies.length);
        } else if (!reduced || now - lastPaint >= 250) {
          setProgress(elapsedRef.current / SLIDE_MS);
          lastPaint = now;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [movies.length, reduced, rotationEnabled, heroInView]);

  const active = movies[activeIndex % movies.length];

  useEffect(() => {
    setPreviewArmed(false);
    if (!active?.id || reduced || tabHidden || !heroInView) return;
    const timer = setTimeout(() => setPreviewArmed(true), PREVIEW_DELAY);
    return () => clearTimeout(timer);
  }, [active?.id, reduced, tabHidden, heroInView]);

  const { trailerKey } = useTrailerKey("movie", active?.id, previewArmed);

  const selectSlide = (index) => {
    elapsedRef.current = 0;
    lastTimestampRef.current = performance.now();
    setProgress(0);
    setActiveIndex(index);
  };

  if (loading) return <div className="hero-feature skeleton w-full" />;
  if (!movies.length || !active) return null;

  const title = titleOf(active);
  const year = yearOf(active);
  const rating = ratingOf(active);

  return (
    <section
      ref={heroRef}
      className="hero-feature relative w-full overflow-clip"
      aria-roledescription="carousel"
      aria-label="Featured titles"
    >
      {movies.map((movie, index) => (
        <div key={movie.id} className={`absolute inset-0 transition-opacity duration-700 ease-out motion-reduce:transition-none ${index === activeIndex ? "opacity-100" : "opacity-0"}`} aria-hidden={index !== activeIndex}>
          <img src={backdropUrl(movie.backdrop_path)} alt="" className="h-full w-full object-cover object-top" loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : "low"} />
        </div>
      ))}

      <YouTubePreview
        trailerKey={trailerKey}
        title={title}
        active={Boolean(previewArmed && heroInView && !tabHidden && !reduced && trailerKey)}
        paused={!rotationEnabled || tabHidden || !heroInView}
        className="hero-carousel-preview absolute left-1/2 top-1/2"
      />

      <div className="hero-feature-scrim pointer-events-none absolute inset-0" aria-hidden="true" />

      <div className="relative flex min-h-[inherit] items-end px-4 pb-24 pt-12 sm:px-6 md:px-10 md:pb-28">
        <div key={active.id} className="animate-fade-up w-full max-w-xl motion-reduce:animate-none">
          <p className="home-kicker mb-4">Featured tonight</p>
          <h1 className="display-title text-[clamp(2rem,4vw,3.5rem)] leading-[1.05] text-ink [overflow-wrap:anywhere]">{title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-white/80">
            {year && <span className="tabular-nums">{year}</span>}
            {rating && <><span className="text-white/40" aria-hidden="true">·</span><span className="inline-flex items-center gap-1.5 tabular-nums"><Star size={13} className="fill-gold text-gold" aria-hidden="true" />{rating}<span className="text-white/55">/ 10</span></span></>}
            <span className="rounded border border-white/20 px-2 py-0.5 text-[10px] uppercase tracking-wider text-white/75">Movie</span>
          </div>
          <p className="mt-4 line-clamp-2 max-w-md text-body text-white/80">{active.overview}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button onClick={() => navigate(`/watch/movie/${active.id}`)} className="inline-flex items-center gap-2 rounded-lg bg-accent px-6 py-3 text-caption font-semibold text-white transition duration-200 hover:scale-[1.02] hover:bg-accent-hover active:scale-[0.98]"><Play size={16} className="fill-current" aria-hidden="true" />Watch trailer</button>
            <button onClick={() => navigate(`/details/movie/${active.id}`)} className="inline-flex items-center gap-2 rounded-lg border border-hairline-strong bg-white/5 px-6 py-3 text-caption font-semibold text-ink backdrop-blur-sm transition duration-200 hover:bg-white/10"><Info size={16} aria-hidden="true" />More info</button>
          </div>
        </div>
      </div>

      <div className="absolute inset-x-4 bottom-5 flex items-center justify-between gap-2 sm:inset-x-6 md:inset-x-10 md:bottom-6">
        <div className="flex items-center gap-0.5" role="group" aria-label="Choose a featured title">
        {movies.map((movie, index) => (
          <button type="button" key={movie.id} onClick={() => selectSlide(index)} aria-label={`Show ${titleOf(movie)}`} aria-current={index === activeIndex ? "true" : undefined} className="group flex h-11 w-7 items-center px-0.5 sm:w-10">
            <span className="block h-[3px] w-full overflow-hidden rounded-full bg-white/25 group-hover:bg-white/50">
              <span className={`block h-full origin-left bg-ink ${reduced ? "" : "transition-transform duration-75 linear"}`} style={{ transform: `scaleX(${index === activeIndex ? progress : index < activeIndex ? 1 : 0})` }} />
            </span>
          </button>
        ))}
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <span className="mr-2 hidden text-caption tabular-nums text-white/65 sm:inline" aria-hidden="true">{String(activeIndex + 1).padStart(2, "0")} / {String(movies.length).padStart(2, "0")}</span>
          <button type="button" onClick={() => setRotationOverride(!rotationEnabled)} aria-label={rotationEnabled ? "Pause slideshow" : "Resume slideshow"} aria-pressed={!rotationEnabled} className="hero-control">
            {rotationEnabled ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          </button>
          <button type="button" onClick={() => selectSlide((activeIndex - 1 + movies.length) % movies.length)} aria-label="Previous featured title" className="hero-control"><ChevronLeft size={19} aria-hidden="true" /></button>
          <button type="button" onClick={() => selectSlide((activeIndex + 1) % movies.length)} aria-label="Next featured title" className="hero-control"><ChevronRight size={19} aria-hidden="true" /></button>
        </div>
      </div>
    </section>
  );
};

export default HeroCarousel;
