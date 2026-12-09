import React, { useCallback, useEffect, useRef, useState } from "react";
import videojs from "video.js";
import "video.js/dist/video-js.css";
import "videojs-youtube";
import {
  Play,
  Pause,
  Volume2,
  Volume1,
  VolumeX,
  ArrowLeft,
  Expand,
  Minimize,
  PictureInPicture2,
  RotateCcw,
  RotateCw,
  AlertTriangle,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  setPlaying,
  setMuted,
  setCurrentTime,
  setDuration,
} from "../redux/slices/videoSlice";
import MediaRail from "./MediaRail";
import { isPlayableType, titleOf } from "../lib/media";
import { backdropUrl } from "../lib/images";
import { useReducedMotion } from "../lib/useReducedMotion";
import { allowsPlayerShortcut, formatTime } from "../lib/player";
import PlayerInformation from "./PlayerInformation";
import Seo from "./Seo";

const CONTROLS_HIDE_DELAY = 3000;
const SEEK_STEP = 10;

const VideoPlayer = () => {
  const videoRef = useRef(null);
  const playerRef = useRef(null);
  const shellRef = useRef(null);
  const hideControlsTimer = useRef(null);

  const { id, type } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { isPlaying, isMuted, currentTime, duration } = useSelector(
    (state) => state.video
  );

  const [trailerUrl, setTrailerUrl] = useState(null);
  const [meta, setMeta] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isPictureInPicture, setIsPictureInPicture] = useState(false);
  const [isMiniPlayer, setIsMiniPlayer] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [volume, setVolume] = useState(1);
  const lastAudibleVolumeRef = useRef(1);
  const audioSyncTimerRef = useRef(null);
  const [buffered, setBuffered] = useState(0);
  const [scrubbing, setScrubbing] = useState(false);
  const scrubbingRef = useRef(false);
  const [playbackStarted, setPlaybackStarted] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [nativePiPSupported, setNativePiPSupported] = useState(false);
  const reduced = useReducedMotion();

  /*
    `isPlaying` is mirrored into a ref because the controls auto-hide timer is
    registered from Video.js event handlers that are bound once at init. The
    original read `isPlaying` directly from the closure, so it was frozen at
    its first-render value and auto-hide behaved unpredictably.
  */
  const isPlayingRef = useRef(isPlaying);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const showControlsTemporarily = useCallback(() => {
    setControlsVisible(true);
    if (hideControlsTimer.current) clearTimeout(hideControlsTimer.current);
    if (isPlayingRef.current) {
      hideControlsTimer.current = setTimeout(
        () => {
          const shell = shellRef.current;
          if (!scrubbingRef.current && !shell?.matches(":focus-visible") && !shell?.querySelector(":focus-visible")) setControlsVisible(false);
        },
        CONTROLS_HIDE_DELAY
      );
    }
  }, []);

  const syncAudioState = useCallback((player) => {
    const nextVolume = player.volume();
    if (nextVolume > 0) lastAudibleVolumeRef.current = nextVolume;
    setVolume(nextVolume);
    dispatch(setMuted(player.muted()));
  }, [dispatch]);

  const deferAudioSync = useCallback(() => {
    clearTimeout(audioSyncTimerRef.current);
    // YouTube commands cross an iframe boundary; its immediate getters still
    // describe the previous state when the plugin emits volumechange.
    audioSyncTimerRef.current = setTimeout(() => {
      audioSyncTimerRef.current = null;
      const player = playerRef.current;
      if (player && !player.isDisposed()) syncAudioState(player);
    }, 350);
  }, [syncAudioState]);

  // ---- Data ---------------------------------------------------------------

  useEffect(() => {
    if (!isPlayableType(type)) {
      setError("That address doesn't point to a movie or show.");
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();

    const fetchData = async () => {
      setIsLoading(true);
      setError(null);
      setTrailerUrl(null);
      setPlaybackStarted(false);
      setWaiting(false);
      setBuffered(0);
      dispatch(setCurrentTime(0));
      dispatch(setDuration(0));
      dispatch(setPlaying(false));
      try {
        const res = await fetch(
          `https://api.themoviedb.org/3/${type}/${id}?language=en-US&append_to_response=videos,recommendations`,
          {
            signal: controller.signal,
            headers: {
              accept: "application/json",
              Authorization: `Bearer ${import.meta.env.VITE_TMDB_READ_TOKEN}`,
            },
          }
        );
        if (!res.ok) throw new Error(`TMDB responded ${res.status}`);
        const data = await res.json();
        if (controller.signal.aborted) return;

        const trailer =
          data.videos?.results?.find(
            (v) => v.site === "YouTube" && v.type === "Trailer" && v.key
          ) ||
          data.videos?.results?.find((v) => v.site === "YouTube" && v.key);

        setMeta(data);
        const seenRecommendationIds = new Set([String(id)]);
        setRecommendations(
          (data.recommendations?.results || [])
            .filter(
              (item) =>
                item?.id &&
                !seenRecommendationIds.has(String(item.id)) &&
                seenRecommendationIds.add(String(item.id))
            )
            .slice(0, 40)
        );
        setTrailerUrl(
          trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null
        );
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Failed to fetch data", err);
          setError("Couldn't load this trailer. Please try again.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    fetchData();
    return () => controller.abort();
  }, [id, type, retryKey, dispatch]);

  // ---- Player lifecycle ---------------------------------------------------

  /*
    Initialised synchronously against a freshly-created <video> node.

    The original wrapped this in setTimeout(…, 100) and disposed the player in
    two places (the effect cleanup AND the top of init), which raced under
    StrictMode's double-invoked effects and produced intermittent
    "player was disposed" errors. There is now exactly one owner and no timer.
  */
  useEffect(() => {
    if (isLoading || error || !trailerUrl || !videoRef.current) return;

    // Captured for the cleanup closure — videoRef.current may have changed
    // by the time cleanup runs.
    const mount = videoRef.current;

    const videoEl = document.createElement("video");
    videoEl.className =
      "video-js vjs-default-skin video-element vjs-big-play-centered";
    videoEl.playsInline = true;
    mount.appendChild(videoEl);

    const player = videojs(videoEl, {
      techOrder: ["youtube"],
      autoplay: !reduced,
      muted: false,
      controls: false,
      // `fill` makes Video.js size itself to its container instead of its
      // built-in 300x150. The CSS in index.css under `.gt-stage` backs this
      // up for the YouTube iframe, which Video.js doesn't size for us.
      fluid: false,
      fill: true,
      responsive: true,
      loadingSpinner: false,
      sources: [{ src: trailerUrl, type: "video/youtube" }],
      youtube: {
        ytControls: 0,
        enablePrivacyEnhancedMode: true,
        playsinline: 1,
        rel: 0,
      },
    });

    playerRef.current = player;

    const syncDuration = () => {
      const d = player.duration();
      if (Number.isFinite(d) && d > 0) dispatch(setDuration(d));
    };

    let nativeVideo;
    const enteredPiP = () => setIsPictureInPicture(true);
    const leftPiP = () => setIsPictureInPicture(false);
    player.ready(() => {
      if (player.isDisposed()) return;
      syncDuration();
      setVolume(player.volume());
      dispatch(setMuted(player.muted()));
      const frame = player.el()?.querySelector("iframe");
      if (frame) {
        frame.tabIndex = -1;
        frame.title = `${titleOf(meta)} trailer`;
      }
      nativeVideo = player.el()?.querySelector("video");
      setNativePiPSupported(Boolean(nativeVideo?.currentSrc && ((nativeVideo.requestPictureInPicture && document.pictureInPictureEnabled) || nativeVideo.webkitSupportsPresentationMode?.("picture-in-picture"))));
      nativeVideo?.addEventListener("enterpictureinpicture", enteredPiP);
      nativeVideo?.addEventListener("leavepictureinpicture", leftPiP);
    });
    player.on("playing", () => { setPlaybackStarted(true); setWaiting(false); });
    player.on("waiting", () => setWaiting(true));
    player.on("canplay", () => setWaiting(false));

    /*
      With the YouTube tech, duration() returns 0 until playback actually
      begins, which left the seek bar dead (max={duration || 0}) for the first
      seconds. Polling until it resolves fixes the scrub bar on load.
    */
    const durationPoll = setInterval(() => {
      const d = player.duration();
      if (Number.isFinite(d) && d > 0) {
        dispatch(setDuration(d));
        clearInterval(durationPoll);
      }
    }, 400);

    player.on("loadedmetadata", syncDuration);
    player.on("durationchange", syncDuration);
    player.on("timeupdate", () => {
      dispatch(setCurrentTime(player.currentTime() || 0));
    });
    player.on("progress", () => {
      try {
        const b = player.buffered();
        if (b?.length) setBuffered(b.end(b.length - 1));
      } catch {
        // Some techs throw when buffered() is queried too early.
      }
    });
    player.on("play", () => {
      isPlayingRef.current = true;
      dispatch(setPlaying(true));
      showControlsTemporarily();
    });
    player.on("pause", () => {
      isPlayingRef.current = false;
      setWaiting(false);
      dispatch(setPlaying(false));
      setControlsVisible(true);
    });
    player.on("ended", () => {
      isPlayingRef.current = false;
      dispatch(setPlaying(false));
      setWaiting(false);
      setControlsVisible(true);
    });
    player.on("volumechange", () => {
      if (audioSyncTimerRef.current === null) syncAudioState(player);
    });
    player.on("error", () => {
      console.error("Video player error", player.error());
      setError("This trailer failed to play. You can retry or return to its details.");
      setIsFullScreen(false);
      setIsLoading(false);
    });

    return () => {
      clearInterval(durationPoll);
      clearTimeout(hideControlsTimer.current);
      clearTimeout(audioSyncTimerRef.current);
      audioSyncTimerRef.current = null;
      nativeVideo?.removeEventListener("enterpictureinpicture", enteredPiP);
      nativeVideo?.removeEventListener("leavepictureinpicture", leftPiP);
      playerRef.current = null;
      if (!player.isDisposed()) player.dispose();
      // Video.js replaces the element it's given; clear whatever remains.
      if (mount) mount.innerHTML = "";
    };
  }, [trailerUrl, dispatch, showControlsTemporarily, syncAudioState, isLoading, error, reduced, meta]);

  // ---- Fullscreen ---------------------------------------------------------

  /*
    Derived from the browser's own fullscreenchange event rather than toggled
    by hand. Pressing Esc previously left the icon showing "minimize" forever.
  */
  useEffect(() => {
    const onChange = () => {
      const active = Boolean(
        document.fullscreenElement ||
          document.webkitFullscreenElement
      );
      setIsFullScreen(active);
      showControlsTemporarily();
    };
    const events = ["fullscreenchange", "webkitfullscreenchange"];
    events.forEach((e) => document.addEventListener(e, onChange));
    return () => events.forEach((e) => document.removeEventListener(e, onChange));
  }, [showControlsTemporarily]);

  useEffect(() => {
    if (!isFullScreen) return;
    const originalOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = originalOverflow;
    };
  }, [isFullScreen]);

  const toggleFullscreen = useCallback(async () => {
    const shell = shellRef.current;
    if (!shell) return;

    setIsMiniPlayer(false);
    try {
      if (isFullScreen) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (document.fullscreenElement || document.webkitFullscreenElement) {
          await exit?.call(document);
        }
        setIsFullScreen(false);
      } else {
        const request = shell.requestFullscreen || shell.webkitRequestFullscreen;

        // iPhone Safari has historically not allowed arbitrary elements to
        // enter native fullscreen. Use the same full-window presentation
        // Video.js recommends for unsupported mobile environments.
        if (!videojs.browser.IS_IOS && request) {
          await request.call(shell);
        }
        setIsFullScreen(true);
      }
    } catch (error) {
      // Some embedded browsers reject native fullscreen even on desktop.
      // The same full-window presentation used on iPhone remains available.
      setIsFullScreen(!isFullScreen || Boolean(document.fullscreenElement || document.webkitFullscreenElement));
      console.warn("Native fullscreen unavailable; using full-window presentation:", error);
    }
  }, [isFullScreen]);

  // ---- Controls -----------------------------------------------------------

  const togglePlay = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    if (player.paused()) player.play()?.catch(() => {});
    else player.pause();
  }, []);

  const toggleMute = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    const nextMuted = !(isMuted || volume === 0);
    const nextVolume = volume === 0 && !nextMuted ? lastAudibleVolumeRef.current : volume;
    deferAudioSync();
    if (nextVolume !== volume) { player.volume(nextVolume); setVolume(nextVolume); }
    player.muted(nextMuted);
    dispatch(setMuted(nextMuted));
  }, [isMuted, volume, dispatch, deferAudioSync]);

  const seekBy = useCallback((delta) => {
    const player = playerRef.current;
    if (!player) return;
    const next = Math.max(
      0,
      Math.min(player.duration() || 0, (player.currentTime() || 0) + delta)
    );
    player.currentTime(next);
  }, []);

  const changeVolume = useCallback((value) => {
    const player = playerRef.current;
    if (!player) return;
    deferAudioSync();
    player.volume(value);
    if (value > 0) {
      lastAudibleVolumeRef.current = value;
      player.muted(false);
      dispatch(setMuted(false));
    }
    setVolume(value);
  }, [deferAudioSync, dispatch]);

  const handleSeek = (e) => {
    const time = parseFloat(e.target.value);
    dispatch(setCurrentTime(time));
    if (playerRef.current) playerRef.current.currentTime(time);
  };

  const togglePiP = useCallback(async () => {
    if (isMiniPlayer) { setIsMiniPlayer(false); return; }
    if (isFullScreen) await toggleFullscreen();
    const video = playerRef.current?.el()?.querySelector("video");
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        setIsPictureInPicture(false);
        return;
      }
      if (video?.requestPictureInPicture && document.pictureInPictureEnabled) {
        await video.requestPictureInPicture();
        setIsPictureInPicture(true);
        return;
      }
      if (video?.webkitSupportsPresentationMode?.("picture-in-picture")) {
        const entering = video.webkitPresentationMode !== "picture-in-picture";
        video.webkitSetPresentationMode(entering ? "picture-in-picture" : "inline");
        setIsPictureInPicture(entering);
        return;
      }
    } catch (error) {
      console.warn("Native picture in picture was rejected:", error);
    }

    // The YouTube tech is a cross-origin iframe, so browsers do not expose a
    // native <video> for PiP. Keep the control useful with an in-app floating
    // player that works consistently on iPhone, Android and desktop.
    setIsMiniPlayer((current) => !current);
  }, [isFullScreen, isMiniPlayer, toggleFullscreen]);

  // Keyboard shortcuts, the standard set every video site implements.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !e.defaultPrevented && !e.target.closest?.('[role="dialog"]') && (isFullScreen || isMiniPlayer)) {
        e.preventDefault();
        if (isFullScreen) toggleFullscreen();
        else setIsMiniPlayer(false);
        return;
      }
      if (!allowsPlayerShortcut(e)) return;
      const handled = {
        " ": togglePlay,
        k: togglePlay,
        f: toggleFullscreen,
        m: toggleMute,
        ArrowLeft: () => seekBy(-SEEK_STEP),
        ArrowRight: () => seekBy(SEEK_STEP),
        j: () => seekBy(-SEEK_STEP),
        l: () => seekBy(SEEK_STEP),
        ArrowUp: () => changeVolume(Math.min(1, volume + 0.1)),
        ArrowDown: () => changeVolume(Math.max(0, volume - 0.1)),
      }[e.key];

      if (handled) {
        e.preventDefault();
        handled();
        showControlsTemporarily();
        return;
      }

      if (/^[0-9]$/.test(e.key) && playerRef.current) {
        e.preventDefault();
        const d = playerRef.current.duration();
        if (d) playerRef.current.currentTime((parseInt(e.key, 10) / 10) * d);
        showControlsTemporarily();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    togglePlay,
    toggleFullscreen,
    toggleMute,
    seekBy,
    changeVolume,
    volume,
    showControlsTemporarily,
    isFullScreen,
    isMiniPlayer,
  ]);

  useEffect(
    () => () => {
      if (hideControlsTimer.current) clearTimeout(hideControlsTimer.current);
    },
    []
  );

  const detailsTo = isPlayableType(type) ? `/details/${type}/${id}` : "/";
  const handleBack = () => navigate(detailsTo);

  const progressPercent = duration ? Math.max(0, Math.min(100, (currentTime / duration) * 100)) : 0;
  const bufferedPercent = duration ? Math.max(0, Math.min(100, (buffered / duration) * 100)) : 0;
  const title = meta ? titleOf(meta) : "";
  const backdrop = backdropUrl(meta?.backdrop_path || meta?.poster_path, "w1280");
  const pipLabel = nativePiPSupported ? (isPictureInPicture ? "Exit picture in picture" : "Picture in picture") : (isMiniPlayer ? "Return to player" : "Mini player");

  // ---- Render -------------------------------------------------------------

  if (!isLoading && (error || !trailerUrl)) {
    return (
      <main className="player-page player-error-page">
        <Seo
          title={title ? `Watch ${title}` : "Trailer unavailable"}
          description={
            title
              ? `Watch the trailer for ${title} on Goofy Tube.`
              : "This trailer is not currently available on Goofy Tube."
          }
          path={`/watch/${type}/${id}`}
          noIndex
        />
        <AlertTriangle size={36} className="text-faint" aria-hidden="true" />
        <h1 className="mt-5 text-h1 text-ink">
          {error ? "Playback problem" : "No trailer available"}
        </h1>
        <p className="mt-2 max-w-sm text-body text-muted">
          {error ?? `We couldn't find a trailer for ${title || "this title"}.`}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button
            onClick={handleBack}
            className="details-primary-action"
          >
            {isPlayableType(type) ? "View details" : "Go home"}
          </button>
          {error && isPlayableType(type) && <button type="button" onClick={() => setRetryKey((value) => value + 1)} className="details-secondary-action">Try again</button>}
        </div>
      </main>
    );
  }

  const controlsShown = controlsVisible || !isPlaying || scrubbing || waiting;

  /*
    The player used to be a full-bleed 16:9 stage at up to 100svh with the
    navbar and footer hidden, which made every trailer look like it had
    force-entered fullscreen. It's now a contained theatre inside the page
    frame; real fullscreen is an explicit action, and only then do the
    max-width, rounding and aspect ratio drop away.
  */
  const stageClass = isFullScreen
    ? "gt-stage gt-stage-fullscreen fixed inset-0 z-[100] h-[100dvh] w-screen rounded-none bg-black"
    : isMiniPlayer
      ? "gt-stage gt-mini-player fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-3 z-[90] aspect-video w-[min(88vw,420px)] overflow-clip rounded-sheet bg-black shadow-2xl ring-1 ring-white/20 sm:right-5"
      : "gt-stage relative aspect-video w-full overflow-clip rounded-sheet bg-black ring-1 ring-hairline";

  return (
    <main className="player-page">
      <Seo
        title={title ? `Watch ${title}` : "Watch trailer"}
        description={
          title
            ? `Watch the trailer for ${title} on Goofy Tube.`
            : "Watch movie and series trailers on Goofy Tube."
        }
        path={`/watch/${type}/${id}`}
        noIndex
      />
      <div className="player-container">
        {!isFullScreen && (
          <div className="player-page-heading">
            <button
              onClick={handleBack}
              className="details-back"
            >
              <ArrowLeft size={16} aria-hidden="true" /> Back to details
            </button>
            <p className="player-now-playing">Watching trailer</p>
          </div>
        )}

        <div className={isMiniPlayer ? "player-placeholder aspect-video w-full" : ""}>
          {isMiniPlayer && <div className="player-placeholder-copy">
            {backdrop && <img src={backdrop} alt="" />}
            <div><p>Playing in the mini player</p><button type="button" className="details-secondary-action" onClick={() => setIsMiniPlayer(false)}>Return to player</button></div>
          </div>}
          <div
            ref={shellRef}
            className={`${stageClass} player-stage ${controlsShown ? "" : "cursor-none"}`}
            role="region"
            aria-label={`${title || "Title"} trailer player`}
            tabIndex={0}
            data-controls-visible={controlsShown}
            onFocusCapture={showControlsTemporarily}
            onBlurCapture={showControlsTemporarily}
            onMouseMove={showControlsTemporarily}
            onTouchStart={showControlsTemporarily}
          >
          {/* Sizing lives in index.css under `.gt-stage` — see the note there
              about Video.js's default 300x150 and YouTube's attribute-sized
              iframe. */}
          <div className="absolute inset-0" onClick={togglePlay}>
            <div ref={videoRef} data-vjs-player className="h-full w-full" />
          </div>

          {!playbackStarted && backdrop && <img src={backdrop} alt="" className="player-loading-backdrop" />}

          {(isLoading || waiting) && (
            <div role="status" aria-label={isLoading ? "Loading trailer" : "Buffering trailer"} className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <span className="sr-only">{isLoading ? "Loading trailer…" : "Buffering trailer…"}</span>
              <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-accent" />
            </div>
          )}

          {/* Title bar over the video, fades with the controls. */}
          <div
            className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center
                        gap-3 bg-gradient-to-b from-black/80 to-transparent px-4 pb-10 pt-3
                        transition-opacity duration-300 ${
                          controlsShown ? "opacity-100" : "opacity-0"
                        }`}
          >
            <span className="truncate text-caption font-medium text-white/90">
              {title ? `${title} · Trailer` : "Loading trailer…"}
            </span>
          </div>

          {/* Centre play affordance while paused */}
          {!isPlaying && !isLoading && (
            <button
              onClick={togglePlay}
              aria-label="Play trailer"
              className="absolute left-1/2 top-1/2 z-20 flex h-16 w-16 -translate-x-1/2
                         -translate-y-1/2 items-center justify-center rounded-full
                         bg-accent text-white transition hover:scale-105 hover:bg-accent-hover"
            >
              <Play size={24} className="ml-1 fill-current" aria-hidden="true" />
            </button>
          )}

          {/* Control bar */}
          <div
            className={`gt-player-controls absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/95
                        via-black/55 to-transparent px-3 pb-3 pt-14 transition-opacity
                        duration-300 md:px-4 ${
                          controlsShown ? "opacity-100" : "pointer-events-none opacity-0"
                        }`}
            aria-label="Playback controls"
            role="group"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Scrub bar. Visible track is thin, but the input's hit area is
                the full 16px height so it's easy to grab. */}
            <div className="group/scrub relative mb-1 h-6 w-full">
              <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-white/25">
                <div
                  className="absolute inset-y-0 left-0 bg-white/40"
                  style={{ width: `${bufferedPercent}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-accent"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div
                className={`pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2
                            -translate-y-1/2 rounded-full bg-accent transition-transform
                            duration-150 ${
                              scrubbing ? "scale-125" : "scale-0 group-hover/scrub:scale-100 group-focus-within/scrub:scale-100"
                            }`}
                style={{ left: `${progressPercent}%` }}
              />
              <input
                type="range"
                min="0"
                max={duration || 0}
                disabled={!duration}
                value={Math.min(currentTime, duration || 0)}
                onChange={handleSeek}
                onPointerDown={(event) => { scrubbingRef.current = true; setScrubbing(true); event.currentTarget.setPointerCapture(event.pointerId); }}
                onPointerUp={() => { scrubbingRef.current = false; setScrubbing(false); showControlsTemporarily(); }}
                onPointerCancel={() => { scrubbingRef.current = false; setScrubbing(false); showControlsTemporarily(); }}
                onLostPointerCapture={() => { scrubbingRef.current = false; setScrubbing(false); showControlsTemporarily(); }}
                step="0.1"
                aria-label="Seek"
                aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
                className="absolute inset-0 h-full w-full cursor-pointer appearance-none
                           bg-transparent [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4
                           [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-transparent
                           [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4
                           [&::-webkit-slider-thumb]:appearance-none
                           [&::-webkit-slider-thumb]:bg-transparent"
              />
            </div>

            <div className="player-control-row">
              <button
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause" : "Play"}
                className="player-control-button"
              >
                {isPlaying ? (
                  <Pause size={18} className="fill-current" aria-hidden="true" />
                ) : (
                  <Play size={18} className="fill-current" aria-hidden="true" />
                )}
              </button>

              <button
                onClick={() => seekBy(-SEEK_STEP)}
                aria-label="Back 10 seconds"
                className="player-control-button player-skip"
              >
                <RotateCcw size={17} aria-hidden="true" />
              </button>
              <button
                onClick={() => seekBy(SEEK_STEP)}
                aria-label="Forward 10 seconds"
                className="player-control-button player-skip"
              >
                <RotateCw size={17} aria-hidden="true" />
              </button>

              {/* A stable desktop volume cluster; phones use device volume. */}
              <div className="player-volume">
                <button
                  onClick={toggleMute}
                  aria-label={isMuted || volume === 0 ? "Unmute" : "Mute"}
                  aria-pressed={isMuted || volume === 0}
                  className="player-control-button"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX size={17} aria-hidden="true" />
                  ) : volume < 0.5 ? (
                    <Volume1 size={17} aria-hidden="true" />
                  ) : (
                    <Volume2 size={17} aria-hidden="true" />
                  )}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={isMuted ? 0 : volume}
                  onChange={(e) => changeVolume(parseFloat(e.target.value))}
                  aria-label="Volume"
                  className="player-volume-slider"
                />
              </div>

              <span className="player-time">
                {formatTime(currentTime)}
                <span className="text-white/40"> / </span>
                {formatTime(duration)}
              </span>

              <div className="flex-1" />

              <button
                onClick={togglePiP}
                aria-label={pipLabel}
                aria-pressed={isMiniPlayer || isPictureInPicture}
                className="player-control-button player-mini-button"
              >
                <PictureInPicture2 size={18} aria-hidden="true" /><span className="player-mini-label">{pipLabel}</span>
              </button>
              <button
                onClick={toggleFullscreen}
                aria-label={isFullScreen ? "Exit fullscreen" : "Fullscreen"}
                className="player-control-button"
              >
                {isFullScreen ? (
                  <Minimize size={17} aria-hidden="true" />
                ) : (
                  <Expand size={17} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
        </div>

        {meta && <PlayerInformation media={meta} type={type} id={id} />}
      </div>

      {recommendations.length > 0 && !isFullScreen && <div className="player-recommendations"><MediaRail title="More like this" items={recommendations} fallbackType={type} /></div>}
    </main>
  );
};

export default VideoPlayer;
