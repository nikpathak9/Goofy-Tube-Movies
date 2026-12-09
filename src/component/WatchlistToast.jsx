import React, { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { useWatchlist, WATCHLIST_FEEDBACK } from "../lib/useWatchlist";

const WatchlistToast = () => {
  const { user, setSaved } = useWatchlist();
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState("");
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const email = user?.email;

  useEffect(() => {
    const show = (event) => {
      if (event.detail?.email !== email) return;
      setError("");
      setNotice({ ...event.detail });
    };
    window.addEventListener(WATCHLIST_FEEDBACK, show);
    return () => window.removeEventListener(WATCHLIST_FEEDBACK, show);
  }, [email]);

  useEffect(() => {
    if (!notice || hovered || focused) return;
    const timer = setTimeout(() => setNotice(null), 8000);
    return () => clearTimeout(timer);
  }, [notice, hovered, focused]);

  useEffect(() => {
    setNotice(null);
    setError("");
  }, [email]);

  const undo = () => {
    if (!setSaved(notice.itemKey, !notice.saved)) {
      setError("Couldn’t update your watch list. Please try again.");
      return;
    }
    setNotice({ ...notice, saved: !notice.saved, undone: true });
  };

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[80] mx-auto max-w-md">
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {notice && `${notice.title} ${notice.saved ? "added to" : "removed from"} your watch list.${notice.undone ? " Change undone." : ""}`}
      </div>
      {notice && notice.email === email && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-sheet border border-hairline-strong bg-surface px-4 py-3 text-caption text-ink shadow-2xl" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocusCapture={() => setFocused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
          <Check size={18} className="shrink-0 text-accent-hover" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{notice.title}</p>
            <p className="text-muted">{notice.undone ? "Change undone" : notice.saved ? "Added to your watch list" : "Removed from your watch list"}</p>
            {error && <p role="alert" className="mt-1 text-accent-hover">{error}</p>}
          </div>
          {!notice.undone && <button type="button" onClick={undo} className="min-h-11 px-2 font-semibold text-ink underline decoration-hairline-strong underline-offset-4 hover:text-accent-hover">Undo</button>}
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss watch list notification" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink"><X size={17} aria-hidden="true" /></button>
        </div>
      )}
    </div>
  );
};

export default WatchlistToast;
