import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowUpRight, Check, ChevronDown, Keyboard, Plus, Star } from "lucide-react";
import { ratingOf, titleOf, yearOf } from "../lib/media";
import { useWatchlist } from "../lib/useWatchlist";
import ExpandableSynopsis from "./ExpandableSynopsis";

const SHORTCUTS = [["Space / K", "Play or pause"], ["← / → · J / L", "Seek 10 seconds"], ["↑ / ↓", "Adjust volume"], ["M", "Mute or unmute"], ["F", "Toggle fullscreen"], ["0–9", "Jump to a percentage of the trailer"]];

export default function PlayerInformation({ media, type, id }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { watchlist, isAuthenticated, toggle } = useWatchlist();
  const title = titleOf(media);
  const year = yearOf(media);
  const rating = ratingOf(media);
  const key = `${type}:${id}`;
  const saved = isAuthenticated && watchlist.includes(key);
  const toggleSaved = () => {
    if (!isAuthenticated) {
      navigate("/signin", { state: { from: `${location.pathname}${location.search}` } });
      return;
    }
    toggle(key, { title });
  };

  return <section className="player-information" aria-labelledby="player-title">
    <div className="player-information-heading">
      <div className="min-w-0">
        <p className="home-kicker">Trailer</p>
        <h1 id="player-title">{title}</h1>
        <div className="player-title-meta">
          {[year, ...((media.genres || []).slice(0, 2).map((genre) => genre.name))].filter(Boolean).map((part) => <span key={part}>{part}</span>)}
          {rating && <span className="inline-flex items-center gap-1.5"><Star size={13} className="fill-gold text-gold" aria-hidden="true" />{rating}<span className="sr-only">out of 10 on TMDB</span></span>}
        </div>
      </div>
      <div className="player-information-actions">
        <button type="button" className="details-secondary-action" onClick={toggleSaved} aria-pressed={saved} aria-label={!isAuthenticated ? `Sign in to add ${title} to watch list` : saved ? `Remove ${title} from watch list` : `Add ${title} to watch list`}>
          {saved ? <Check size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
          {!isAuthenticated ? "Sign in to add to watch list" : saved ? "Remove from watch list" : "Add to watch list"}
        </button>
        <Link to={`/details/${type}/${id}`} className="details-primary-action">Full details<ArrowUpRight size={16} aria-hidden="true" /></Link>
      </div>
    </div>
    <ExpandableSynopsis text={media.overview || "No synopsis is available for this title yet."} className="player-synopsis" />
    <details className="player-shortcuts">
      <summary><Keyboard size={17} aria-hidden="true" />Keyboard shortcuts<ChevronDown size={15} className="player-shortcuts-chevron" aria-hidden="true" /></summary>
      <dl>{SHORTCUTS.map(([keys, description]) => <div key={keys}><dt><kbd>{keys}</kbd></dt><dd>{description}</dd></div>)}</dl>
    </details>
  </section>;
}
