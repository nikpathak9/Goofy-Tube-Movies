let pending;

/** Share the official API with the full player, without replacing its callback. */
export function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (pending) return pending;
  pending = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    let settled = false;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearInterval(poll);
      clearTimeout(timeout);
      script.removeEventListener("error", onError);
      if (window.onYouTubeIframeAPIReady === ready) window.onYouTubeIframeAPIReady = previous;
      if (error) { pending = undefined; reject(error); }
      else resolve(window.YT);
    };
    const ready = () => {
      try { previous?.(); } finally { if (window.YT?.Player) finish(); }
    };
    const onError = () => finish(new Error("YouTube player unavailable"));
    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"], script[src="https://www.youtube.com/player_api"]');
    const script = existing || document.createElement("script");
    const poll = setInterval(() => { if (window.YT?.Player) finish(); }, 100);
    const timeout = setTimeout(() => finish(new Error("YouTube player timed out")), 10000);
    window.onYouTubeIframeAPIReady = ready;
    script.addEventListener("error", onError, { once: true });
    if (!existing) {
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      document.head.appendChild(script);
    }
  });
  return pending;
}
