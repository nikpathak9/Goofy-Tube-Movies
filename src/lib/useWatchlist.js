import { useCallback, useEffect, useMemo, useState } from "react";
import { readUser, useAuth } from "./useAuth";

const CHANGED = "watchlist:changed";
export const WATCHLIST_FEEDBACK = "watchlist:feedback";

function storageKey(email) {
  return email ? `watchlist:${encodeURIComponent(email.trim().toLowerCase())}` : null;
}

function read(key) {
  if (!key) return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(parsed) ? [...new Set(parsed.filter((item) => typeof item === "string"))] : [];
  } catch {
    return [];
  }
}

/** Authenticated, per-user watchlist synchronized within and across tabs. */
export function useWatchlist() {
  const { user, isAuthenticated } = useAuth();
  const key = useMemo(() => storageKey(user?.email), [user?.email]);
  const [watchlist, setWatchlist] = useState(() => read(key));

  useEffect(() => {
    const sync = (event) => {
      if (!event.detail?.key || event.detail.key === key) setWatchlist(read(key));
    };
    setWatchlist(read(key));
    window.addEventListener(CHANGED, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGED, sync);
      window.removeEventListener("storage", sync);
    };
  }, [key]);

  const update = useCallback((itemKey, saved, title) => {
    // A queued Undo must never write into the account that has signed out.
    if (!key || storageKey(readUser()?.email) !== key) return false;
    const current = read(key);
    const nextSaved = saved ?? !current.includes(itemKey);
    const next = nextSaved
      ? [...new Set([...current, itemKey])]
      : current.filter((entry) => entry !== itemKey);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      return false;
    }
    setWatchlist(next);
    window.dispatchEvent(new CustomEvent(CHANGED, { detail: { key } }));
    if (title) {
      window.dispatchEvent(new CustomEvent(WATCHLIST_FEEDBACK, {
        detail: { email: user.email, itemKey, title, saved: nextSaved },
      }));
    }
    return true;
  }, [key, user]);

  const toggle = useCallback((itemKey, options = {}) =>
    update(itemKey, undefined, options.title), [update]);
  const setSaved = useCallback((itemKey, saved) =>
    update(itemKey, saved), [update]);

  return { watchlist, toggle, setSaved, user, isAuthenticated };
}
