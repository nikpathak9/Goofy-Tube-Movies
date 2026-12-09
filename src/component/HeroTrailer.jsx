import React, { useEffect, useState } from "react";
import { Volume2, VolumeX, RotateCcw, Pause, Play } from "lucide-react";
import YouTubePreview from "./YouTubePreview";
import { useReducedMotion } from "../lib/useReducedMotion";
import { useInView } from "../lib/useInView";

/** The shared player confirms playback before revealing video over the still. */
export default function HeroTrailer({ backdropSrc, trailerKey, title, className = "" }) {
  const reduced = useReducedMotion();
  const [containerRef, inView] = useInView({ once: false, threshold: 0.25, rootMargin: "0px" });
  const [armed, setArmed] = useState(false);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [replayKey, setReplayKey] = useState(0);
  const [tabHidden, setTabHidden] = useState(() => document.hidden);
  const permitted = Boolean(trailerKey && inView && !tabHidden && !reduced);

  useEffect(() => {
    setArmed(false);
    if (!permitted) return;
    const timer = setTimeout(() => setArmed(true), 2200);
    return () => clearTimeout(timer);
  }, [permitted, trailerKey]);

  useEffect(() => {
    const sync = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pageshow", sync);
    return () => { document.removeEventListener("visibilitychange", sync); window.removeEventListener("pageshow", sync); };
  }, []);

  return (
    <>
      <div ref={containerRef} className={`details-hero-media absolute inset-0 overflow-clip ${className}`}>
      {backdropSrc && <img src={backdropSrc} alt="" className="absolute inset-0 h-full w-full object-cover object-center" fetchPriority="high" />}
      <YouTubePreview trailerKey={trailerKey} title={title} active={permitted && armed} paused={paused} muted={muted} replayKey={replayKey} onReadyChange={setReady} className="details-trailer-frame" />
      <div className="details-hero-scrim pointer-events-none absolute inset-0" aria-hidden="true" />
      </div>
      {ready && permitted && <div className="details-trailer-controls" role="group" aria-label="Background trailer controls">
        <button type="button" className="details-rail-control" onClick={() => setPaused((value) => !value)} aria-label={paused ? "Resume background trailer" : "Pause background trailer"} aria-pressed={paused}>{paused ? <Play size={17} aria-hidden="true" /> : <Pause size={17} aria-hidden="true" />}</button>
        <button type="button" className="details-rail-control" onClick={() => { setPaused(false); setReplayKey((value) => value + 1); }} aria-label="Replay background trailer"><RotateCcw size={17} aria-hidden="true" /></button>
        <button type="button" className="details-rail-control" onClick={() => setMuted((value) => !value)} aria-label={muted ? "Unmute background trailer" : "Mute background trailer"} aria-pressed={!muted}>{muted ? <VolumeX size={17} aria-hidden="true" /> : <Volume2 size={17} aria-hidden="true" />}</button>
      </div>}
    </>
  );
}
