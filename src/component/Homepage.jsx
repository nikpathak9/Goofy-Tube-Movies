import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setPopular, setTopRated, setTVPopular, setTVTopRated, setLoading, setError } from "../redux/slices/movieSlice";
import HeroCarousel from "./HeroCarousel";
import GenreFilter from "./GenreFilter";
import MediaRail from "./MediaRail";
import SeriesSpotlight from "./SeriesSpotlight";
import Seo from "./Seo";
import { absoluteSiteUrl } from "../lib/seo";
import { discoveryItems, seriesSpotlight } from "../lib/discovery";

const FEEDS = [
  ["movie/popular", "movie", setPopular],
  ["movie/top_rated", "movie", setTopRated],
  ["tv/popular", "tv", setTVPopular],
  ["tv/top_rated", "tv", setTVTopRated],
];

const Homepage = () => {
  const dispatch = useDispatch();
  const { popular, topRated, tvPopular, tvTopRated, isLoading, error } = useSelector((state) => state.movies);
  const [requested, setRequested] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    dispatch(setLoading(true));
    dispatch(setError(null));
    const load = async () => {
      const settled = await Promise.allSettled(FEEDS.map(async ([endpoint, type]) => {
        const response = await fetch(`https://api.themoviedb.org/3/${endpoint}?language=en-US&page=1`, {
          signal: controller.signal,
          headers: { accept: "application/json", Authorization: `Bearer ${import.meta.env.VITE_TMDB_READ_TOKEN}` },
        });
        if (!response.ok) throw new Error(`TMDB responded ${response.status}`);
        const data = await response.json();
        return discoveryItems(data.results, type);
      }));
      if (controller.signal.aborted) return;
      settled.forEach((result, index) => dispatch(FEEDS[index][2](result.status === "fulfilled" ? result.value : [])));
      if (settled.every((result) => result.status === "rejected")) dispatch(setError("We couldn’t load titles right now. Please try again."));
      dispatch(setLoading(false));
      setRequested(true);
    };
    load();
    return () => controller.abort();
  }, [dispatch, retryKey]);

  const loading = !requested || isLoading;
  const spotlight = seriesSpotlight([...tvPopular, ...tvTopRated]);

  return (
    <main className="home-page">
      <Seo description="Discover popular and top-rated movies and TV shows, watch trailers, and build your watch list on Goofy Tube." jsonLd={{
        "@context": "https://schema.org", "@type": "WebSite", name: "Goofy Tube", url: absoluteSiteUrl("/"),
        description: "Discover popular and top-rated movies and TV shows, watch trailers, and build your watch list.",
      }} />
      <HeroCarousel items={popular} loading={loading} />

      {error ? (
        <div className="px-4 py-16 text-center md:px-10" role="alert">
          <h1 className="text-h1 text-ink">A brief intermission</h1>
          <p className="mt-3 text-body text-muted">{error}</p>
          <button type="button" onClick={() => setRetryKey((key) => key + 1)} className="mt-6 min-h-11 rounded-lg bg-accent px-6 text-caption font-semibold text-white hover:bg-accent-hover">Try again</button>
        </div>
      ) : (
        <>
          <MediaRail title="Popular right now" subtitle="Find your next movie night." items={popular} fallbackType="movie" loading={loading} href="/browse/movie" linkLabel="Browse movies" className="home-rail" />
          <GenreFilter items={[...popular, ...topRated]} loading={loading} />
          <SeriesSpotlight item={spotlight} loading={loading} />
          <MediaRail title="Critically acclaimed" subtitle="Highly rated films, ready to discover." items={topRated} fallbackType="movie" loading={loading} href="/browse/movie?sort=vote_average.desc" linkLabel="Top-rated movies" className="home-rail" />
          <MediaRail title="Series worth starting" subtitle="Your next episode is waiting." items={tvPopular} fallbackType="tv" loading={loading} href="/browse/tv" linkLabel="Browse series" className="home-rail" />
          <MediaRail title="Top-rated series" items={tvTopRated} fallbackType="tv" loading={loading} href="/browse/tv?sort=vote_average.desc" linkLabel="Explore series" className="home-rail" />
        </>
      )}
    </main>
  );
};

export default Homepage;
