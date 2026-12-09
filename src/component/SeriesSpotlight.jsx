import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Star } from "lucide-react";
import { backdropImage } from "../lib/images";
import { detailsPath, ratingOf, titleOf, yearOf } from "../lib/media";

const SeriesSpotlight = ({ item, loading }) => {
  if (loading) return <div className="px-4 py-7 md:px-10 md:py-9" role="status" aria-label="Loading series spotlight"><div className="skeleton min-h-80 rounded-sheet" /></div>;
  if (!item) return null;
  const image = backdropImage(item.backdrop_path);
  const title = titleOf(item);
  const year = yearOf(item);
  const rating = ratingOf(item);
  return (
    <section className="px-4 py-7 md:px-10 md:py-9" aria-labelledby="series-spotlight-heading">
      <div className="home-series-spotlight relative isolate overflow-hidden rounded-sheet border border-hairline bg-surface">
        {image && <img src={image.src} srcSet={image.srcSet} sizes="(max-width: 1280px) 100vw, 1600px" alt="" loading="lazy" decoding="async" className="absolute inset-0 -z-20 h-full w-full object-cover object-center" />}
        <div className="home-spotlight-scrim pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
        <div className="max-w-xl p-6 pt-24 sm:p-9 sm:pt-24 md:p-12">
          <p className="home-kicker">Series spotlight</p>
          <h2 id="series-spotlight-heading" className="mt-3 text-[clamp(1.8rem,3.5vw,2.8rem)] font-bold leading-tight tracking-tight text-ink">{title}</h2>
          <p className="mt-3 flex items-center gap-3 text-caption text-white/80">{year && <span>{year}</span>}<span>Series</span>{rating && <span className="inline-flex items-center gap-1"><Star size={12} className="fill-gold text-gold" aria-hidden="true" />{rating} / 10</span>}</p>
          <p className="mt-4 line-clamp-2 max-w-md text-body text-white/80">{item.overview}</p>
          <Link to={detailsPath(item, "tv")} aria-label={`Explore ${title}`} className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/40 bg-black/20 px-5 text-caption font-semibold text-white transition hover:border-white/70 hover:bg-white/10">Explore series<ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
      </div>
    </section>
  );
};

export default SeriesSpotlight;
