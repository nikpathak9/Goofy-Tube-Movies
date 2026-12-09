import React, { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useLocation, useParams, useSearchParams } from "react-router-dom";
import { ArrowUpRight, Film, Search, SearchX, SlidersHorizontal, TrendingUp, Tv, X } from "lucide-react";
import MediaCard from "./MediaCard";
import Reveal from "./Reveal";
import Seo from "./Seo";
import { detailsPath, resolveMediaType } from "../lib/media";
import { posterImage } from "../lib/images";

const FILTERS = [["all", "All titles", Film], ["movie", "Movies", Film], ["tv", "Series", Tv]];
const SORTS = [["relevance", "Relevance"], ["rating", "Highest rated"], ["newest", "Newest first"]];
const SUGGESTIONS = ["Interstellar", "Breaking Bad", "The Dark Knight", "Stranger Things"];

function SearchPage() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const query = (params.get("q") || "").trim();
  const [draft, setDraft] = useState(query);
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("relevance");
  const [retryKey, setRetryKey] = useState(0);
  const [response, setResponse] = useState({ query: null, items: [], status: "loading" });
  const inputRef = useRef(null);

  useEffect(() => { setDraft(query); }, [query]);

  useEffect(() => {
    if (location.state?.focusSearch) inputRef.current?.focus({ preventScroll: true });
  }, [location.state]);

  useEffect(() => {
    const trimmed = draft.trim();
    if (trimmed === query) return;
    const timer = setTimeout(() => {
      setParams(trimmed ? { q: trimmed } : {}, { replace: true, preventScrollReset: true });
    }, 350);
    return () => clearTimeout(timer);
  }, [draft, query, setParams]);

  useEffect(() => {
    const controller = new AbortController();
    setResponse({ query, items: [], status: "loading" });
    const load = async () => {
      try {
        const endpoint = query
          ? `search/multi?query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`
          : "trending/all/week?language=en-US";
        const result = await fetch(`https://api.themoviedb.org/3/${endpoint}`, {
          signal: controller.signal,
          headers: { accept: "application/json", Authorization: `Bearer ${import.meta.env.VITE_TMDB_READ_TOKEN}` },
        });
        if (!result.ok) throw new Error(`TMDB responded ${result.status}`);
        const payload = await result.json();
        if (controller.signal.aborted) return;
        const seen = new Set();
        const items = (payload.results || []).filter((item) => {
          const path = detailsPath(item);
          if (!path || item.adult || seen.has(path)) return false;
          seen.add(path);
          return true;
        });
        setResponse({ query, items, status: "ready" });
      } catch (error) {
        if (!controller.signal.aborted && error.name !== "AbortError") setResponse({ query, items: [], status: "error" });
      }
    };
    load();
    return () => controller.abort();
  }, [query, retryKey]);

  const loading = draft.trim() !== query || response.query !== query || response.status === "loading";
  const items = response.query === query ? response.items : [];
  const counts = {
    all: items.length,
    movie: items.filter((item) => resolveMediaType(item) === "movie").length,
    tv: items.filter((item) => resolveMediaType(item) === "tv").length,
  };
  const visible = useMemo(() => {
    const filtered = response.items.filter((item) => filter === "all" || resolveMediaType(item) === filter);
    if (sort === "rating") filtered.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
    if (sort === "newest") filtered.sort((a, b) =>
      (b.release_date || b.first_air_date || "").localeCompare(a.release_date || a.first_air_date || ""));
    return filtered;
  }, [response.items, filter, sort]);

  const searchFor = (value) => {
    const trimmed = value.trim();
    setDraft(trimmed);
    setFilter("all");
    setParams(trimmed ? { q: trimmed } : {}, { preventScrollReset: true });
  };

  return (
    <main className="search-page relative isolate mx-auto max-w-[1440px] px-4 pb-20 pt-10 sm:px-6 md:px-10 md:pt-16">
      <Seo title={query ? `Search: ${query}` : "Search movies and series"} description="Find your next movie or series. Search titles and explore what is trending this week on Goofy Tube." path="/search" noIndex />

      <section aria-labelledby="search-heading" className="search-intro relative pb-8 md:pb-10">
        <div className="search-artwork pointer-events-none absolute right-0 top-0 hidden h-64 w-[43%] items-center justify-center gap-3 overflow-hidden lg:flex" aria-hidden="true">
          {items.filter((item) => item.poster_path).slice(0, 3).map((item, index) => (
            <img key={`${item.media_type}-${item.id}`} src={posterImage(item.poster_path).src} alt="" className={`w-[29%] rounded-sheet object-cover shadow-2xl ${index === 1 ? "-translate-y-5 rotate-3" : "translate-y-6 -rotate-6"}`} />
          ))}
        </div>
        <div className="relative max-w-2xl">
          <p className="eyebrow flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />The next great watch starts here</p>
          <h1 id="search-heading" className="mt-5 text-[clamp(2.5rem,5vw,4.5rem)] font-semibold leading-[1.04] tracking-[-0.045em] text-ink">Find your next<br /><span className="text-accent-hover">obsession.</span></h1>
          <p className="mt-5 max-w-md text-body text-muted">A film you love. A series you can’t stop watching.<br className="hidden sm:block" /> Discover something worth your time.</p>
        </div>

        <form role="search" onSubmit={(event) => { event.preventDefault(); searchFor(draft); }} className="search-form relative mt-8 flex items-center gap-2 rounded-2xl border border-hairline-strong bg-surface p-2 pl-4 transition focus-within:border-accent/70 focus-within:ring-4 focus-within:ring-accent/10 sm:gap-3 sm:p-3 sm:pl-5">
          <Search size={22} className="hidden shrink-0 text-accent-hover sm:block" aria-hidden="true" />
          <label htmlFor="title-search" className="sr-only">Search movies and series</label>
          <input ref={inputRef} id="title-search" type="search" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Search movies, series, and more…" autoComplete="off" maxLength={200} aria-controls="search-results" className="min-w-0 flex-1 bg-transparent py-3 text-sm text-ink outline-none placeholder:text-muted focus-visible:outline-none sm:text-[1rem]" />
          {draft && <button type="button" onClick={() => { searchFor(""); inputRef.current?.focus(); }} aria-label="Clear search" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink"><X size={18} aria-hidden="true" /></button>}
          <button type="submit" aria-label="Search titles" className="flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-caption font-semibold text-white transition hover:bg-accent-hover sm:px-6"><span className="hidden sm:inline">Search</span><ArrowUpRight size={18} aria-hidden="true" /></button>
        </form>
        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="mr-1 text-xs text-muted">Try searching</span>
          {SUGGESTIONS.map((title) => <button type="button" key={title} onClick={() => searchFor(title)} className="min-h-9 rounded-full border border-hairline px-3 text-xs text-muted transition hover:border-accent/40 hover:bg-accent-soft hover:text-ink">{title}</button>)}
        </div>
      </section>

      <section id="search-results" aria-labelledby="results-heading" aria-busy={loading} className="border-t border-hairline pt-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">{query ? <Search size={12} aria-hidden="true" /> : <TrendingUp size={13} className="text-accent-hover" aria-hidden="true" />}{query ? "Your search" : "In the spotlight"}</p>
            <h2 id="results-heading" className="break-words text-h2 text-ink">{query ? <>Results for “{query}”</> : "Trending this week"}</h2>
          </div>
          <label className="flex min-h-11 items-center gap-2 text-caption text-muted"><SlidersHorizontal size={15} aria-hidden="true" /><span className="sr-only">Sort results</span><select value={sort} onChange={(event) => setSort(event.target.value)} className="min-h-11 max-w-full rounded-lg border border-hairline bg-surface px-3 text-caption text-ink focus:outline-none focus:ring-2 focus:ring-accent/50">{SORTS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter search results">
            {FILTERS.map(([key, label, Icon]) => <button type="button" key={key} onClick={() => setFilter(key)} aria-pressed={filter === key} className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-caption font-medium transition ${filter === key ? "border-accent/40 bg-accent-soft text-ink" : "border-hairline text-muted hover:border-hairline-strong hover:text-ink"}`}><Icon size={14} aria-hidden="true" />{label}{!loading && response.status === "ready" && <span className="text-[11px] tabular-nums opacity-60">{counts[key]}</span>}</button>)}
          </div>
          <p role="status" aria-live="polite" aria-atomic="true" className="text-xs text-muted">{loading ? "Finding titles…" : response.status === "error" ? "Search unavailable" : `${visible.length} ${visible.length === 1 ? "title" : "titles"}${filter !== "all" ? ` · ${filter === "tv" ? "Series" : "Movies"}` : ""}`}</p>
        </div>

        {loading ? (
          <div className="search-results-grid media-grid mt-7 gap-4" aria-hidden="true">{Array.from({ length: 12 }, (_, index) => <div key={index} className="media-grid-item"><div className="skeleton aspect-[2/3] rounded-card" /></div>)}</div>
        ) : response.status === "error" ? (
          <div className="search-empty mt-7 flex min-h-64 flex-col items-center justify-center rounded-sheet border border-hairline px-5 py-12 text-center"><SearchX size={30} className="text-accent-hover" aria-hidden="true" /><h3 className="mt-4 text-h2 text-ink">A brief intermission</h3><p className="mt-2 max-w-sm text-body text-muted">We couldn’t load titles right now. Please try again.</p><button type="button" onClick={() => setRetryKey((key) => key + 1)} className="mt-5 min-h-11 rounded-full bg-accent px-6 text-caption font-semibold text-white hover:bg-accent-hover">Try again</button></div>
        ) : visible.length === 0 ? (
          <div className="search-empty mt-7 flex min-h-64 flex-col items-center justify-center rounded-sheet border border-hairline px-5 py-12 text-center"><SearchX size={30} className="text-muted" aria-hidden="true" /><h3 className="mt-4 text-h2 text-ink">{items.length ? "Try another category" : "No titles found"}</h3><p className="mt-2 max-w-sm text-body text-muted">{items.length ? "There are no matches in this category. See all titles to keep exploring." : "Try a different title, check the spelling, or discover what’s trending."}</p><button type="button" onClick={() => items.length ? setFilter("all") : searchFor("")} className="mt-5 min-h-11 rounded-full border border-hairline-strong px-6 text-caption font-semibold text-ink hover:bg-surface-2">{items.length ? "Show all titles" : "Explore trending titles"}</button></div>
        ) : (
          <div data-media-layout className="search-results-grid media-grid mt-7 gap-4">{visible.map((item, index) => <Reveal key={`${item.media_type}-${item.id}`} delay={(index % 6) * 35} data-media-slot className="media-grid-item"><MediaCard item={item} className="w-full" /></Reveal>)}</div>
        )}
      </section>
    </main>
  );
}

// Router parameters are already decoded; preserve literal '%' characters.
export default function SearchRoute() {
  const { query } = useParams();
  if (query !== undefined) return <Navigate to={`/search?${new URLSearchParams({ q: query })}`} replace />;
  return <SearchPage />;
}
