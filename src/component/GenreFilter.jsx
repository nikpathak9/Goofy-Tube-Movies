import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Film } from "lucide-react";
import { genreArtwork } from "../lib/discovery";
import { backdropImage } from "../lib/images";

/** Visual entry points into the existing genre-filtered Movies browser. */
const GenreFilter = ({ items = [], loading = false }) => (
  <section className="home-genres px-4 py-7 md:px-10 md:py-9" aria-labelledby="home-genres-heading">
    <div className="mb-5 flex items-center justify-between gap-4">
      <h2 id="home-genres-heading" className="home-section-heading">Explore by genre</h2>
      <Link to="/browse/movie" className="home-section-link">All genres <ArrowUpRight size={15} aria-hidden="true" /></Link>
    </div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {genreArtwork(items).map((genre) => {
        const image = backdropImage(genre.image);
        return (
          <Link key={genre.id} to={`/browse/movie?genre=${genre.id}`} className="home-genre-tile group relative aspect-[4/3] overflow-hidden rounded-sheet border border-hairline bg-surface-2" aria-label={`Browse ${genre.name} movies`}>
            {image ? <img src={image.src} srcSet={image.srcSet} sizes="(max-width: 639px) 45vw, (max-width: 1023px) 30vw, 240px" alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <div className={`flex h-full w-full items-center justify-center ${loading ? "skeleton" : "home-genre-fallback"}`}><Film size={32} className="text-white/20" aria-hidden="true" /></div>}
            <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" aria-hidden="true" />
            <span className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 text-sm font-semibold text-white sm:text-[1rem]">{genre.name}<ArrowUpRight size={16} className="opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true" /></span>
          </Link>
        );
      })}
    </div>
  </section>
);

export default GenreFilter;
