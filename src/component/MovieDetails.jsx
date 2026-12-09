import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowDown, Star, Play, Plus, Check } from "lucide-react";
import MediaRail from "./MediaRail";
import HeroTrailer from "./HeroTrailer";
import DetailsRail from "./DetailsRail";
import WatchAvailability from "./WatchAvailability";
import { isPlayableType, titleOf, ratingOf } from "../lib/media";
import { profileImage, posterImage, backdropImage, backdropUrl } from "../lib/images";
import { useWatchlist } from "../lib/useWatchlist";
import Seo from "./Seo";
import { absoluteSiteUrl, seoDescription } from "../lib/seo";
import { discoveryItems } from "../lib/discovery";

const CACHE_TTL = 3600 * 1000; // 1 hour
const MAX_MEDIA_CACHE_ENTRIES = 12;
const DEFAULT_WATCH_REGION = "IN";
const mediaCache = new Map();

/** Reads a cached payload, tolerating corrupt or evicted entries. */
function readCache(key) {
  const cached = mediaCache.get(key);
  if (!cached) return null;
  if (Date.now() - cached.timestamp <= CACHE_TTL) return cached.value;
  mediaCache.delete(key);
  return null;
}

function writeCache(key, value) {
  mediaCache.delete(key);
  mediaCache.set(key, { value, timestamp: Date.now() });
  while (mediaCache.size > MAX_MEDIA_CACHE_ENTRIES) {
    mediaCache.delete(mediaCache.keys().next().value);
  }
}

const MovieDetails = () => {
  const { id, type } = useParams();
  const navigate = useNavigate();
  const { watchlist, toggle: toggleWatchlistKey, isAuthenticated } = useWatchlist();
  const location = useLocation();
  const watchKey = `${type}:${id}`;
  const toggleWatchlist = () => {
    if (!isAuthenticated) {
      navigate("/signin", { state: { from: `${location.pathname}${location.search}` } });
      return;
    }
    toggleWatchlistKey(watchKey, { title: titleOf(media) });
  };

  const [media, setMedia] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  // Reuse the trailer key from the detail payload; no extra lookup is needed.
  const [trailerKey, setTrailerKey] = useState(null);
  const [cast, setCast] = useState([]);
  const [directors, setDirectors] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [images, setImages] = useState([]);
  const [watchProviders, setWatchProviders] = useState({});
  const [watchRegion, setWatchRegion] = useState(DEFAULT_WATCH_REGION);
  const [providersLoading, setProvidersLoading] = useState(true);
  const [providersError, setProvidersError] = useState(false);
  const [providersRetryKey, setProvidersRetryKey] = useState(0);
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);
  const synopsisRef = useRef(null);
  const [canExpandSynopsis, setCanExpandSynopsis] = useState(false);

  useEffect(() => {
    const paragraph = synopsisRef.current;
    if (!paragraph) return;
    const measure = () => {
      const lineHeight = parseFloat(getComputedStyle(paragraph).lineHeight);
      setCanExpandSynopsis(paragraph.scrollHeight > lineHeight * 2 + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(paragraph);
    return () => observer.disconnect();
  }, [loading, media?.overview]);

  useEffect(() => { setSynopsisExpanded(false); setWatchRegion(DEFAULT_WATCH_REGION); }, [id, type]);
  /* The pathname boundary also resets the background player on title changes. */
  const heroKey = `${type}:${id}`;
  /*
    Guard against an invalid :type in the URL (e.g. /details/person/123).
    `loading` must be cleared here too — the fetch effect below bails out for
    invalid types, so nothing else would ever turn it off and the page would
    sit on the skeleton forever instead of showing "not found".
  */
  useEffect(() => {
    if (!isPlayableType(type)) {
      setNotFound(true);
      setLoading(false);
    }
  }, [type]);

  /*
    One request instead of five (plus one per TV season). `append_to_response`
    folds credits, videos, images and recommendations into the detail call.
  */
  useEffect(() => {
    if (!isPlayableType(type)) return;
    const controller = new AbortController();

    const applyPayload = (data) => {
      setMedia(data);
      setImages(data.images?.backdrops?.slice(0, 12) || []);
      setRecommendations(data.recommendations?.results || []);
      setCast(data.credits?.cast?.slice(0, 12) || []);

      const crew = data.credits?.crew || [];
      setDirectors(
        type === "movie"
          ? crew.filter(({ job }) => job === "Director")
          : crew.filter(
              ({ job, known_for_department }) =>
                job === "Director" || known_for_department === "Directing"
            )
      );

      const videos = data.videos?.results || [];
      const trailer =
        videos.find((v) => v.site === "YouTube" && v.type === "Trailer" && v.key) ||
        videos.find((v) => v.site === "YouTube" && v.type === "Teaser" && v.key) ||
        videos.find((v) => v.site === "YouTube" && v.key);
      setTrailerKey(trailer?.key ?? null);
    };

    const fetchAll = async () => {
      setLoading(true);
      setNotFound(false);

      const cacheKey = `tmdb_${type}_${id}_v2`;
      const cached = readCache(cacheKey);
      if (cached) {
        applyPayload(cached);
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(
          `https://api.themoviedb.org/3/${type}/${id}?language=en-US&append_to_response=credits,videos,images,recommendations&include_image_language=en,null`,
          {
            method: "GET",
            signal: controller.signal,
            headers: {
              accept: "application/json",
              Authorization: `Bearer ${import.meta.env.VITE_TMDB_READ_TOKEN}`,
            },
          }
        );
        if (res.status === 404) {
          setNotFound(true);
          return;
        }
        if (!res.ok) throw new Error(`TMDB responded ${res.status}`);

        const data = await res.json();
        if (controller.signal.aborted) return;
        applyPayload(data);
        writeCache(cacheKey, data);
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Failed to fetch media details:", err);
          setNotFound(true);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    fetchAll();
    return () => controller.abort();
  }, [id, type]);

  useEffect(() => {
    if (!isPlayableType(type)) return;
    const controller = new AbortController();

    const applyProviders = (results) => {
      const nextProviders = results || {};
      setWatchProviders(nextProviders);
    };

    const fetchProviders = async () => {
      setProvidersLoading(true);
      setProvidersError(false);

      const cacheKey = `tmdb_watch_${type}_${id}_v1`;
      const cached = readCache(cacheKey);
      if (cached) {
        applyProviders(cached);
        setProvidersLoading(false);
        return;
      }

      try {
        const response = await fetch(
          `https://api.themoviedb.org/3/${type}/${id}/watch/providers`,
          {
            signal: controller.signal,
            headers: {
              accept: "application/json",
              Authorization: `Bearer ${import.meta.env.VITE_TMDB_READ_TOKEN}`,
            },
          }
        );
        if (!response.ok) throw new Error(`TMDB responded ${response.status}`);
        const data = await response.json();
        if (controller.signal.aborted) return;
        applyProviders(data.results);
        writeCache(cacheKey, data.results || {});
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Failed to fetch watch providers:", error);
          setProvidersError(true);
        }
      } finally {
        if (!controller.signal.aborted) setProvidersLoading(false);
      }
    };

    fetchProviders();
    return () => controller.abort();
  }, [id, type, providersRetryKey]);

  const formatDate = (dateStr) => {
    if (!dateStr) return "Unknown";
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return "Unknown";
    return date.toLocaleDateString("en-US", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const formatRuntime = (minutes) => {
    if (!minutes) return "Unknown";
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours ? `${hours}h ${mins}m` : `${mins}m`;
  };

  /* navigate(-1) keeps the user in the app. window.history.back() sent them
     off-site when they arrived via a shared link or a refresh. */
  const handleBack = () => {
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate("/");
  };

  if (loading) {
    return (
      <>
        <Seo
          title="Loading title"
          description="Loading movie or series details on Goofy Tube."
          path={`/details/${type}/${id}`}
          noIndex
        />
        <div className="pt-16">
          <div className="skeleton h-[52vh] w-full" />
          <div className="mx-auto max-w-6xl space-y-3 px-4 py-8 md:px-10">
            <div className="skeleton h-8 w-1/3 rounded" />
            <div className="skeleton h-4 w-2/3 rounded" />
            <div className="skeleton h-4 w-1/2 rounded" />
          </div>
        </div>
      </>
    );
  }

  if (notFound || !media) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
        <Seo
          title="Title not found"
          description="The requested movie or series could not be found on Goofy Tube."
          path={`/details/${type}/${id}`}
          noIndex
        />
        <h1 className="text-h1 text-ink">Title not found</h1>
        <p className="mt-2 text-body text-muted">
          We couldn&rsquo;t find anything at that address.
        </p>
        <button
          onClick={handleBack}
          className="mt-6 rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-ink-invert transition hover:bg-white"
        >
          Go back
        </button>
      </div>
    );
  }

  const title = titleOf(media);
  const rating = ratingOf(media);
  const backdrop = backdropUrl(media.backdrop_path || media.poster_path, "w1280");
  const poster = posterImage(media.poster_path);
  const seoImage = backdropUrl(
    media.backdrop_path || media.poster_path,
    "w1280"
  );
  const directorNames = [...new Set(directors.map((d) => d.name))].slice(0, 3);
  const year = (media.release_date || media.first_air_date || "").slice(0, 4);
  const releaseDate = media.release_date || media.first_air_date || undefined;
  const detailsUrl = absoluteSiteUrl(`/details/${type}/${id}`);
  const detailsDescription = seoDescription(
    media.overview,
    `${title} is available to discover on Goofy Tube.`
  );
  const mediaSchema = {
    "@type": type === "movie" ? "Movie" : "TVSeries",
    name: title,
    url: detailsUrl,
    description: detailsDescription,
    image: seoImage || undefined,
    datePublished: releaseDate,
    genre: media.genres?.map((genre) => genre.name),
    inLanguage: media.original_language || undefined,
    director: directorNames.map((name) => ({ "@type": "Person", name })),
    actor: cast.slice(0, 8).map((person) => ({
      "@type": "Person",
      name: person.name,
    })),
    aggregateRating:
      rating && media.vote_count
        ? {
            "@type": "AggregateRating",
            ratingValue: Number(rating),
            bestRating: 10,
            worstRating: 0,
            ratingCount: media.vote_count,
          }
        : undefined,
    sameAs: `https://www.themoviedb.org/${type}/${id}`,
  };
  const detailsJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      mediaSchema,
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: absoluteSiteUrl("/"),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: type === "movie" ? "Movies" : "Series",
            item: absoluteSiteUrl(`/browse/${type}`),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: title,
            item: detailsUrl,
          },
        ],
      },
    ],
  };

  // Do not infer an age certification from TMDB’s adult-content flag.
  const metaParts = [
    year || null,
    type === "movie"
      ? media.runtime
        ? formatRuntime(media.runtime)
        : null
      : media.number_of_seasons
        ? `${media.number_of_seasons} season${media.number_of_seasons === 1 ? "" : "s"}`
        : null,
    ...(media.genres?.slice(0, 2).map((g) => g.name) || []),
  ].filter(Boolean);

  const creatorNames = [...new Set(media.created_by?.map((person) => person.name) || [])];
  const peopleNames = type === "tv" && creatorNames.length ? creatorNames : directorNames;
  const specs = [
    ["Release", formatDate(media.release_date || media.first_air_date)],
    [
      type === "movie" ? "Runtime" : "Episodes",
      type === "movie"
        ? formatRuntime(media.runtime)
        : /*
             TMDB returns this directly. The old code fired one sequential
             request PER SEASON to count episodes by hand.
           */
          (media.number_of_episodes ?? "Unknown"),
    ],
    [type === "tv" && creatorNames.length ? "Creator" : "Director", peopleNames.length ? peopleNames.join(", ") : "Not specified"],
    [
      type === "movie" ? "Production" : "Network",
      (type === "movie"
        ? media.production_companies?.slice(0, 2).map((c) => c.name).join(", ")
        : media.networks?.map((n) => n.name).join(", ")) || "Not specified",
    ],
    [
      "Country / Language",
      [
        media.production_countries?.[0]?.iso_3166_1,
        media.original_language?.toUpperCase(),
      ]
        .filter(Boolean)
        .join(" / ") || "Not specified",
    ],
  ];

  const inWatchlist = isAuthenticated && watchlist.includes(watchKey);
  const synopsis = media.overview || "No synopsis is available for this title yet.";
  const relatedTitles = discoveryItems(recommendations, type).filter((item) => !(item.id === Number(id) && (item.media_type || type) === type));

  return (
    <main className="details-page">
      <Seo
        title={`${title}${year ? ` (${year})` : ""}`}
        description={detailsDescription}
        path={`/details/${type}/${id}`}
        image={seoImage || "/GT-logo.png"}
        imageAlt={`${title} backdrop`}
        type={type === "movie" ? "video.movie" : "video.tv_show"}
        jsonLd={detailsJsonLd}
      />
      <section className="details-hero" aria-labelledby="details-title">
        <HeroTrailer key={heroKey} backdropSrc={backdrop} trailerKey={trailerKey} title={title} />
        <div className="details-container details-hero-content">
          <button type="button" onClick={handleBack} className="details-back"><ArrowLeft size={16} aria-hidden="true" />Back to browsing</button>
          <div className="details-hero-layout">
            <div className="details-poster">
              {poster ? <img src={poster.src} srcSet={poster.srcSet} sizes="(max-width: 639px) 100px, (max-width: 1023px) 160px, 210px" width="210" height="315" alt={`${title} poster`} fetchPriority="high" /> : <span aria-hidden="true">{title.charAt(0)}</span>}
            </div>
            <div className="details-title-block">
              <p className="home-kicker">{type === "movie" ? "Movie" : "Series"}</p>
              <h1 id="details-title">{title}</h1>
              <div className="details-meta">{metaParts.map((part, index) => <span key={index}>{part}</span>)}</div>
              {rating && <p className="details-rating"><Star size={18} className="fill-gold text-gold" aria-hidden="true" /><strong>{rating}</strong><span> / 10 · TMDB</span></p>}
            </div>
            <div className="details-hero-copy">
              <p ref={synopsisRef} id="details-synopsis" className="details-synopsis" data-expanded={synopsisExpanded}>{synopsis}</p>
              {canExpandSynopsis && <button type="button" className="details-read-more" onClick={() => setSynopsisExpanded((value) => !value)} aria-expanded={synopsisExpanded} aria-controls="details-synopsis">{synopsisExpanded ? "Show less" : "Read more"}</button>}
              <div className="details-actions">
                {trailerKey ? <Link to={`/watch/${type}/${id}`} className="details-primary-action"><Play size={17} className="fill-current" aria-hidden="true" />Watch trailer</Link> : <span className="details-no-trailer">No trailer available</span>}
                <button type="button" onClick={toggleWatchlist} aria-pressed={inWatchlist} aria-label={!isAuthenticated ? `Sign in to add ${title} to watch list` : inWatchlist ? `Remove ${title} from watch list` : `Add ${title} to watch list`} className="details-secondary-action">
                  {inWatchlist ? <Check size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
                  {!isAuthenticated ? "Sign in to add to watch list" : inWatchlist ? "Remove from watch list" : "Add to watch list"}
                </button>
              </div>
              <a href="#watch-availability" className="details-availability-anchor">Where to watch<ArrowDown size={14} aria-hidden="true" /></a>
            </div>
          </div>
        </div>
      </section>

      <div className="details-container details-body">
        <div className="details-information">
          <WatchAvailability title={title} providers={watchProviders} region={watchRegion} onRegionChange={setWatchRegion} loading={providersLoading} error={providersError} onRetry={() => setProvidersRetryKey((key) => key + 1)} />
          <section className="details-panel details-about" aria-labelledby="about-heading">
            <h2 id="about-heading" className="home-section-heading">{type === "movie" ? "About the film" : "About the series"}</h2>
            <dl className="mt-5">{specs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          </section>
        </div>

        {cast.length > 0 && <DetailsRail title="Cast" label={`${title} cast`}>
          {cast.map((actor) => {
            const profile = profileImage(actor.profile_path);
            return <article key={actor.credit_id ?? actor.id} className="details-cast-item">
              {profile ? <img src={profile.src} srcSet={profile.srcSet} sizes="(max-width: 639px) 132px, (max-width: 1023px) 160px, 185px" width="185" height="231" alt={actor.name} loading="lazy" decoding="async" /> : <div className="details-cast-placeholder" aria-hidden="true">{(actor.name || "?").charAt(0)}</div>}
              <h3>{actor.name}</h3><p>{actor.character}</p>
            </article>;
          })}
        </DetailsRail>}

        {images.length > 0 && <DetailsRail title="Gallery" label={`${title} image gallery`} variant="gallery">
          {images.map((image, index) => {
            const still = backdropImage(image.file_path);
            return still && <img key={image.file_path} src={still.src} srcSet={still.srcSet} sizes="(max-width: 639px) 78vw, (max-width: 1023px) 44vw, 420px" alt={`Scene ${index + 1} from ${title}`} loading="lazy" decoding="async" width="780" height="439" className="details-gallery-image" />;
          })}
        </DetailsRail>}
      </div>

      {relatedTitles.length > 0 && <div className="details-recommendations"><MediaRail title="More like this" subtitle={`Keep exploring after ${title}.`} items={relatedTitles} fallbackType={type} /></div>}
    </main>
  );
};

export default MovieDetails;
