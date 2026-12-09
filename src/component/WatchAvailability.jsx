import React, { useState } from "react";
import { ExternalLink } from "lucide-react";

const GROUPS = [["flatrate", "Stream"], ["free", "Watch free"], ["ads", "Free with ads"], ["rent", "Rent"], ["buy", "Buy"]];

function regionName(region) {
  try { return new Intl.DisplayNames([navigator.language], { type: "region" }).of(region) || region; }
  catch { return region; }
}

export default function WatchAvailability({ title, providers, region, onRegionChange, loading, error, onRetry }) {
  const [selected, setSelected] = useState("flatrate");
  const regions = [...new Set(["IN", region, ...Object.keys(providers)])].sort((a, b) => regionName(a).localeCompare(regionName(b)));
  const regional = providers[region];
  const groups = GROUPS.filter(([key]) => regional?.[key]?.length);
  const activeGroup = groups.find(([key]) => key === selected) || groups[0];
  const entries = activeGroup ? [...new Map(regional[activeGroup[0]].map((provider) => [provider.provider_id, provider])).values()] : [];

  return (
    <section id="watch-availability" className="details-panel details-availability" aria-labelledby="availability-heading" tabIndex={-1}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h2 id="availability-heading" className="home-section-heading">Where to watch</h2><p className="mt-1 text-caption text-muted">Availability in {regionName(region)}</p></div>
        <label className="details-region"><span className="sr-only">Watch availability region</span><select aria-label="Watch availability region" value={region} onChange={(event) => { setSelected("flatrate"); onRegionChange(event.target.value); }}>{regions.map((code) => <option key={code} value={code}>{regionName(code)}</option>)}</select></label>
      </div>
      {loading ? (
        <div className="details-provider-grid mt-6" role="status"><span className="sr-only">Loading watch providers…</span>{[0, 1, 2].map((key) => <div key={key} className="skeleton h-28 rounded-lg" aria-hidden="true" />)}</div>
      ) : error ? (
        <div className="details-availability-message" role="status"><p>Watch availability could not be loaded.</p><button type="button" className="details-text-action mt-3" onClick={onRetry}>Try again</button></div>
      ) : activeGroup ? (
        <>
          <div className="details-provider-filters" role="group" aria-label="Ways to watch">{groups.map(([key, label]) => <button key={key} type="button" aria-pressed={key === activeGroup[0]} onClick={() => setSelected(key)}>{label}</button>)}</div>
          <div className="details-provider-grid" aria-live="polite" aria-atomic="true" aria-label={`${activeGroup[1]} providers in ${regionName(region)}`}>
            {entries.map((provider) => <div key={provider.provider_id} className="details-provider">
              {provider.logo_path ? <img src={`https://image.tmdb.org/t/p/w92${provider.logo_path}`} width="44" height="44" alt="" loading="lazy" decoding="async" /> : <span className="details-provider-placeholder" aria-hidden="true">{provider.provider_name?.charAt(0)}</span>}
              <span>{provider.provider_name}</span>
            </div>)}
          </div>
          {regional.link && <a className="details-text-action mt-5" href={regional.link} target="_blank" rel="noreferrer noopener" aria-label={`View watch options for ${title} in ${regionName(region)} on TMDB (opens in a new tab)`}>View watch options<ExternalLink size={14} aria-hidden="true" /></a>}
        </>
      ) : <p className="details-availability-message" role="status">No streaming, rental, or purchase listings are currently available for {regionName(region)}. Try another region to explore its listings.</p>}
      <p className="mt-5 text-xs leading-relaxed text-muted">Availability via <a className="underline underline-offset-2 hover:text-ink" href="https://www.justwatch.com/" target="_blank" rel="noreferrer noopener">JustWatch</a>. Listings can change. Watch options open TMDB&rsquo;s regional watch page.</p>
    </section>
  );
}
