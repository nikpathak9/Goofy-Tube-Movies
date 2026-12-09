import React, { useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, ChevronDown, Film, RotateCcw, SearchX, SlidersHorizontal, Tv, X } from "lucide-react";
import MediaCard from "./MediaCard";
import Reveal from "./Reveal";
import BrowseSkeleton from "./BrowseSkeleton";
import Seo from "./Seo";
import { detailsPath, isPlayableType, titleOf } from "../lib/media";
import { backdropImage } from "../lib/images";
import { parseGenre } from "../lib/discovery";
import { BROWSE_SORTS } from "../lib/browse";
import { useBrowseCatalog } from "../lib/useBrowseCatalog";

const Browse = () => {
  const { type } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeGenre = parseGenre(searchParams.get("genre"));
  const requestedSort = searchParams.get("sort");
  const sort = BROWSE_SORTS.some(([value]) => value === requestedSort) ? requestedSort : "popularity.desc";
  const [genres, setGenres] = useState([]);
  const [genresLoading, setGenresLoading] = useState(true);
  const [genresError, setGenresError] = useState(false);
  const [genreRetry, setGenreRetry] = useState(0);
  const [allGenres, setAllGenres] = useState(false);
  const sentinelRef = useRef(null);
  const sentinelIntersectingRef = useRef(false);
  const { items, loading, loadingMore, error, moreError, hasMore, loadMore, retry } = useBrowseCatalog(type, activeGenre, sort);

  const updateFilter = (name, value) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(name, String(value));
      else next.delete(name);
      return next;
    }, { preventScrollReset: true });
  };
  const clearFilters = () => setSearchParams({}, { preventScrollReset: true });

  useEffect(() => {
    if (!isPlayableType(type)) return;
    const controller = new AbortController();
    setGenres([]);
    setGenresLoading(true);
    setGenresError(false);
    setAllGenres(false);
    const load = async () => {
      try {
        const response = await fetch(`https://api.themoviedb.org/3/genre/${type}/list?language=en-US`, {
          signal: controller.signal,
          headers: { accept: "application/json", Authorization: `Bearer ${import.meta.env.VITE_TMDB_READ_TOKEN}` },
        });
        if (!response.ok) throw new Error(`TMDB responded ${response.status}`);
        const data = await response.json();
        if (!controller.signal.aborted) setGenres(Array.isArray(data.genres) ? data.genres : []);
      } catch (failure) {
        if (!controller.signal.aborted && failure.name !== "AbortError") setGenresError(true);
      } finally {
        if (!controller.signal.aborted) setGenresLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, [type, genreRetry]);

  useEffect(() => {
    sentinelIntersectingRef.current = false;
  }, [type, activeGenre, sort]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || loading || loadingMore || error || moreError || !hasMore || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        sentinelIntersectingRef.current = false;
      } else if (!sentinelIntersectingRef.current) {
        // Reconnecting an observer after a request is not a fresh arrival.
        // Scroll restoration can keep the sentinel visible across renders.
        sentinelIntersectingRef.current = true;
        loadMore();
      }
    }, { threshold: 0.01 });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [items.length, loading, loadingMore, error, moreError, hasMore, loadMore]);

  if (!isPlayableType(type)) return <Navigate to="/" replace />;

  const isSeries = type === "tv";
  const heading = isSeries ? "Series" : "Movies";
  const genreName = genres.find((genre) => genre.id === activeGenre)?.name || (activeGenre ? `Genre ${activeGenre}` : null);
  const hasFilters = Boolean(activeGenre) || sort !== "popularity.desc";
  const featured = items.find((item) => item.backdrop_path);
  const image = backdropImage(featured?.backdrop_path);
  const shownGenres = allGenres ? genres : genres.filter((genre, index) => index < 7 || genre.id === activeGenre);
  const pill = (active) => `inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border px-4 text-caption font-medium transition ${active ? "border-accent/50 bg-accent-soft text-ink" : "border-hairline bg-base/40 text-muted hover:border-hairline-strong hover:text-ink"}`;

  return (
    <main className="browse-page mx-auto max-w-[1760px] px-4 pb-16 pt-7 md:px-10 md:pt-10">
      <Seo title={`Browse ${heading}`} description={`Discover popular, top-rated, and new ${heading.toLowerCase()} on Goofy Tube. Explore genres and find your next great watch.`} path={`/browse/${type}`} />

      <header className="browse-intro relative isolate overflow-hidden rounded-2xl border border-hairline bg-surface">
        {image && <img src={image.src} srcSet={image.srcSet} sizes="(max-width: 767px) 100vw, 800px" alt="" className="browse-intro-artwork pointer-events-none absolute inset-y-0 right-0 -z-20 h-full w-full object-cover md:w-3/5" fetchPriority="low" decoding="async" />}
        <div className="browse-intro-scrim pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
        <div className="relative p-6 sm:p-8 md:p-10">
          <p className="home-kicker">The Goofy Tube collection</p>
          <h1 className="mt-4 text-[clamp(2.75rem,6vw,4.5rem)] font-bold leading-none tracking-[-.045em] text-ink">{heading}<span className="text-accent" aria-hidden="true">.</span></h1>
          <p className="mt-4 max-w-md text-body text-white/75">{isSeries ? "One more episode. A whole new world. Find your next can't-stop-watching series." : "Big-screen stories for every kind of night. Find a film that stays with you."}</p>
          <nav aria-label="Choose collection" className="mt-6 inline-flex gap-1 rounded-full border border-white/15 bg-black/25 p-1">
            {[["movie", "Movies", Film], ["tv", "Series", Tv]].map(([value, label, Icon]) => <Link key={value} to={`/browse/${value}${sort !== "popularity.desc" ? `?sort=${sort}` : ""}`} aria-current={type === value ? "page" : undefined} className={`inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-caption font-semibold transition ${type === value ? "bg-accent text-white" : "text-white/75 hover:bg-white/10 hover:text-white"}`}><Icon size={15} aria-hidden="true" />{label}</Link>)}
          </nav>
        </div>
        {featured && <Link to={detailsPath(featured, type)} className="absolute bottom-8 right-10 hidden max-w-[35%] rounded-lg bg-black/35 px-4 py-3 text-white backdrop-blur-sm transition hover:bg-black/55 md:block"><span className="block text-[10px] uppercase tracking-[.14em] text-white/65">In this collection</span><span className="mt-1 flex items-center gap-3 text-sm font-semibold"><span className="line-clamp-1">{titleOf(featured)}</span><ArrowRight size={16} className="shrink-0" aria-hidden="true" /></span></Link>}
      </header>

      <section aria-labelledby="browse-filters-heading" className="mt-7 rounded-2xl border border-hairline bg-surface/50 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="hidden sm:block"><h2 id="browse-filters-heading" className="text-h2 tracking-tight text-ink">Find your next {isSeries ? "series" : "film"}</h2><p className="mt-1 text-caption text-muted">Start with a genre. Stay for something unexpected.</p></div>
          <label className="flex min-h-11 w-full items-center gap-2 text-caption text-muted sm:w-auto"><SlidersHorizontal size={16} aria-hidden="true" /><span>Sort by</span><select value={sort} onChange={(event) => updateFilter("sort", event.target.value)} className="ml-auto min-h-11 rounded-lg border border-hairline-strong bg-surface px-3 text-caption text-ink focus:outline-none focus:ring-2 focus:ring-accent/50">{BROWSE_SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        </div>
        <div className={`mt-4 flex items-start gap-3 sm:mt-5 ${allGenres ? "flex-col lg:flex-row" : "flex-row"}`}>
          <div id="browse-genre-options" role="group" aria-label="Filter by genre" aria-busy={genresLoading} className={`min-w-0 flex-1 gap-2 ${allGenres ? "flex flex-wrap" : "scrollbar-none flex overflow-x-auto pb-1"}`}>
            <button type="button" className={pill(!activeGenre)} aria-pressed={!activeGenre} onClick={() => updateFilter("genre", null)}>All genres</button>
            {genresLoading ? Array.from({ length: 5 }, (_, index) => <span key={index} className="skeleton h-11 w-24 shrink-0 rounded-full" aria-hidden="true" />) : shownGenres.map((genre) => <button type="button" key={genre.id} className={pill(activeGenre === genre.id)} aria-pressed={activeGenre === genre.id} onClick={() => updateFilter("genre", activeGenre === genre.id ? null : genre.id)}>{genre.name}</button>)}
          </div>
          {!genresLoading && genres.length > 7 && <button type="button" onClick={() => setAllGenres((value) => !value)} aria-expanded={allGenres} aria-controls="browse-genre-options" className="inline-flex min-h-11 w-fit shrink-0 items-center gap-2 rounded-full border border-hairline px-4 text-caption font-medium text-muted transition hover:bg-surface-2 hover:text-ink">{allGenres ? "Fewer genres" : "More genres"}<ChevronDown size={15} className={`transition-transform motion-reduce:transition-none ${allGenres ? "rotate-180" : ""}`} aria-hidden="true" /></button>}
        </div>
        {genresError && <p role="status" className="mt-3 text-caption text-muted">Genres couldn’t be loaded. <button type="button" onClick={() => setGenreRetry((value) => value + 1)} className="min-h-11 font-semibold text-accent-hover underline underline-offset-4">Try again</button></p>}
        {hasFilters && <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-hairline pt-4">{activeGenre && <button type="button" onClick={() => updateFilter("genre", null)} aria-label={`Remove ${genreName} filter`} className="inline-flex min-h-9 items-center gap-2 rounded-full border border-accent/30 bg-accent-soft px-3 text-xs text-ink">{genreName}<X size={13} aria-hidden="true" /></button>}<button type="button" onClick={clearFilters} className="inline-flex min-h-11 items-center gap-1.5 text-caption font-medium text-muted hover:text-ink"><RotateCcw size={13} aria-hidden="true" />Reset filters</button></div>}
      </section>

      <section aria-labelledby="browse-results-heading" className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="browse-results-heading" className="home-section-heading">{genreName ? `${genreName} ${heading.toLowerCase()}` : `Explore ${heading.toLowerCase()}`}</h2><p role="status" aria-live="polite" className="text-xs tabular-nums text-muted">{loading ? "Finding titles…" : error ? "Collection unavailable" : `${items.length} ${items.length === 1 ? "title" : "titles"} loaded`}</p></div>
        {loading ? <BrowseSkeleton label={heading} /> : error ? (
          <div className="search-empty mt-6 flex min-h-64 flex-col items-center justify-center rounded-sheet border border-hairline p-6 text-center" role="alert"><Film size={30} className="text-accent-hover" aria-hidden="true" /><h3 className="mt-4 text-h2 text-ink">A brief intermission</h3><p className="mt-2 max-w-sm text-body text-muted">We couldn’t load this collection. Please try again.</p><button type="button" onClick={retry} className="mt-5 min-h-11 rounded-lg bg-accent px-6 text-caption font-semibold text-white hover:bg-accent-hover">Try again</button></div>
        ) : !items.length ? (
          <div className="search-empty mt-6 flex min-h-64 flex-col items-center justify-center rounded-sheet border border-hairline p-6 text-center"><SearchX size={30} className="text-muted" aria-hidden="true" /><h3 className="mt-4 text-h2 text-ink">Nothing in this collection yet</h3><p className="mt-2 max-w-sm text-body text-muted">Try another genre or reset your filters to keep exploring.</p>{hasFilters && <button type="button" onClick={clearFilters} className="mt-5 min-h-11 rounded-lg border border-hairline-strong px-6 text-caption font-semibold text-ink hover:bg-surface-2">Reset filters</button>}</div>
        ) : (
          <div data-media-layout className="media-grid mt-6 gap-x-4 gap-y-6 sm:gap-y-8">{items.map((item, index) => <Reveal data-media-slot className="media-grid-item" key={`${type}-${item.id}`} delay={(index % 5) * 30}><MediaCard item={item} fallbackType={type} className="w-full" /></Reveal>)}</div>
        )}
        {!loading && !error && items.length > 0 && <div ref={sentinelRef} className="mt-8 flex min-h-24 flex-col items-center justify-center gap-3 border-t border-hairline pt-6">
          {loadingMore ? <p role="status" className="inline-flex items-center gap-3 text-caption text-muted"><span className="h-5 w-5 animate-spin rounded-full border-2 border-hairline-strong border-t-accent motion-reduce:animate-none" aria-hidden="true" />Loading more {heading.toLowerCase()}…</p> : moreError ? <><p role="alert" className="text-caption text-muted">We couldn’t load more titles. Your current results are still here.</p><button type="button" onClick={retry} className="min-h-11 rounded-full border border-hairline-strong px-5 text-caption text-ink hover:bg-surface-2">Try again</button></> : hasMore ? <button type="button" onClick={loadMore} className="min-h-11 rounded-full border border-hairline-strong px-6 text-caption font-medium text-ink transition hover:border-accent/50 hover:bg-accent-soft">Load more {heading.toLowerCase()}</button> : <p className="text-caption text-muted">You’ve explored all the titles in this collection.</p>}
        </div>}
      </section>
    </main>
  );
};

export default Browse;
