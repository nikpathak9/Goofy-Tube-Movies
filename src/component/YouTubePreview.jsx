import React, { useEffect, useRef, useState } from "react";
import { loadYouTubeApi } from "../lib/youtubeApi";
import { previewEmbedUrl } from "../lib/youtube";

/** Reveal confirmed playback only; all other states leave the backdrop visible. */
const YouTubePreview = ({ trailerKey, title, active, paused = false, muted = true, replayKey = 0, onReadyChange, className = "" }) => {
  const mountRef = useRef(null);
  const playerRef = useRef(null);
  const pausedRef = useRef(paused);
  const mutedRef = useRef(muted);
  const [playing, setPlaying] = useState(false);
  pausedRef.current = paused;
  mutedRef.current = muted;

  useEffect(() => {
    setPlaying(false);
    onReadyChange?.(false);
    if (!active || !trailerKey) return;
    const mount = mountRef.current;
    let disposed = false;
    let stopped = false;
    let player;
    let timeout;
    const stop = () => {
      stopped = true;
      setPlaying(false);
      clearTimeout(timeout);
      playerRef.current = null;
      onReadyChange?.(false);
      try { player?.destroy(); } catch { /* Already removed on route change. */ }
      mount?.replaceChildren();
    };
    loadYouTubeApi().then((YT) => {
      if (disposed || !mount) return;
      const frame = document.createElement("iframe");
      frame.src = previewEmbedUrl(trailerKey, { autoplay: false });
      frame.title = `${title} trailer preview`;
      frame.allow = "autoplay; encrypted-media";
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.tabIndex = -1;
      frame.setAttribute("aria-hidden", "true");
      frame.style.cssText = "width:100%;height:100%;border:0;pointer-events:none";
      mount.replaceChildren(frame);
      timeout = setTimeout(() => { if (!disposed) stop(); }, 10000);
      player = new YT.Player(frame, {
        events: {
          onReady: () => {
            if (disposed || stopped) return;
            clearTimeout(timeout);
            playerRef.current = player;
            if (mutedRef.current) player.mute();
            else player.unMute();
            onReadyChange?.(true);
            if (!pausedRef.current) player.playVideo();
          },
          onStateChange: (event) => {
            if (disposed || stopped) return;
            if (event.data === YT.PlayerState.PLAYING) {
              clearTimeout(timeout);
              if (pausedRef.current) { player.pauseVideo(); return; }
              setPlaying(true);
            } else {
              setPlaying(false);
              if (event.data === YT.PlayerState.ENDED && !pausedRef.current) {
                player.seekTo(0, true);
                player.playVideo();
              }
            }
          },
          onError: stop,
          onAutoplayBlocked: stop,
        },
      });
    }).catch(() => { if (!disposed) stop(); });
    return () => {
      disposed = true;
      clearTimeout(timeout);
      playerRef.current = null;
      onReadyChange?.(false);
      try { player?.destroy(); } catch { /* Player may have already failed. */ }
      mount?.replaceChildren();
    };
  }, [active, trailerKey, title, onReadyChange]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    if (paused) { player.pauseVideo(); setPlaying(false); }
    else player.playVideo();
  }, [paused]);

  useEffect(() => {
    const player = playerRef.current;
    if (muted) player?.mute();
    else player?.unMute();
  }, [muted]);

  useEffect(() => {
    if (!replayKey) return;
    const player = playerRef.current;
    player?.seekTo(0, true);
    if (!pausedRef.current) player?.playVideo();
  }, [replayKey]);

  if (!active || !trailerKey) return null;
  return <div ref={mountRef} aria-hidden="true" className={`pointer-events-none ${className}`} style={{ opacity: playing && !paused ? 1 : 0 }} />;
};

export default YouTubePreview;
