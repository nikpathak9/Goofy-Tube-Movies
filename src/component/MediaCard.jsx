import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Check, Info, Plus, Star } from "lucide-react";
import { detailsPath, ratingOf, resolveMediaType, titleOf, yearOf } from "../lib/media";
import { posterImage } from "../lib/images";
import { useWatchlist } from "../lib/useWatchlist";

/** Poster-only card. Hover reveals actions without fetching or playing video. */
const MediaCard = ({ item, fallbackType, className = "" }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { watchlist, toggle, isAuthenticated } = useWatchlist();
  const type = resolveMediaType(item, fallbackType);
  const to = detailsPath(item, fallbackType);
  const title = titleOf(item);
  const year = yearOf(item);
  const rating = ratingOf(item);
  const poster = posterImage(item?.poster_path);
  const watchKey = `${type}:${item?.id}`;
  const inList = isAuthenticated && watchlist.includes(watchKey);

  const toggleWatchlist = () => {
    if (!isAuthenticated) {
      navigate("/signin", { state: { from: `${location.pathname}${location.search}` } });
      return;
    }
    toggle(watchKey, { title });
  };

  if (!to) return null;

  return (
    <article className={`media-card group relative shrink-0 ${item.overview ? "media-card-has-description" : ""} ${className}`}>
      <div className="media-card-surface bg-surface-2 ring-1 ring-hairline">
        <Link to={to} className="media-card-media-link block focus-visible:outline-none" aria-label={`View details for ${title}`}>
          {poster ? (
            <img src={poster.src} srcSet={poster.srcSet} sizes="(max-width: 639px) 46vw, (max-width: 1023px) 30vw, 260px" alt={`${title} poster`} loading="lazy" decoding="async" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-surface-3 text-4xl font-semibold text-faint" aria-hidden="true">{title.charAt(0)}</div>
          )}
          <div className="media-card-gradient pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" aria-hidden="true" />
          <div className="media-card-copy pointer-events-none absolute inset-x-0 bottom-0 p-3 sm:p-4">
            <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-white sm:text-[.9375rem]">{title}</h3>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-white/85">
              {year && <span>{year}</span>}
              {year && rating && <span aria-hidden="true">·</span>}
              {rating && <span className="inline-flex items-center gap-1"><Star size={11} className="fill-gold text-gold" aria-hidden="true" />{rating}</span>}
            </p>
            {item.overview && <p className="media-card-description mt-2 text-xs leading-[1.5] text-white/80">{item.overview}</p>}
          </div>
        </Link>
        <div className="media-card-actions absolute inset-x-3 bottom-3 flex items-center gap-2 sm:inset-x-4 sm:bottom-4">
          <button type="button" onClick={toggleWatchlist} aria-pressed={inList} aria-label={!isAuthenticated ? `Sign in to add ${title} to watch list` : inList ? `Remove ${title} from watch list` : `Add ${title} to watch list`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/40 bg-black/50 text-white transition hover:bg-white/15 active:scale-95">
            {inList ? <Check size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
          </button>
          <Link to={to} className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-accent px-2 text-xs font-semibold text-white transition hover:bg-accent-hover active:scale-[.98]">
            <Info size={14} className="media-card-info-icon shrink-0" aria-hidden="true" />More info
          </Link>
        </div>
      </div>
    </article>
  );
};

export default MediaCard;
