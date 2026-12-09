import { useCallback, useEffect, useRef, useState } from "react";
import { isPlayableType } from "./media";
import { discoveryItems } from "./discovery";
import { browseQuery, browseRequest } from "./browse";

/** Each genre/sort query owns its pages; changing filters cannot append stale titles. */
export function useBrowseCatalog(type, genre, sort) {
  const key = `${type}:${genre || "all"}:${sort}`;
  const [request, setRequest] = useState({ key, page: 1 });
  const [retryKey, setRetryKey] = useState(0);
  const [result, setResult] = useState({ key: null, items: [], page: 0, totalPages: 1, status: "loading" });
  const locked = useRef(true);
  const page = browseRequest(key, request);

  useEffect(() => {
    setRequest((current) => current.key === key ? current : { key, page: 1 });
  }, [key]);

  useEffect(() => {
    if (!isPlayableType(type)) return;
    const controller = new AbortController();
    locked.current = true;
    setResult((current) => ({
      key,
      items: current.key === key && page > 1 ? current.items : [],
      page: current.key === key ? current.page : 0,
      totalPages: current.key === key ? current.totalPages : 1,
      status: page === 1 ? "loading" : "loadingMore",
    }));
    const load = async () => {
      try {
        const response = await fetch(`https://api.themoviedb.org/3/discover/${type}?${browseQuery(type, genre, sort, page)}`, {
          signal: controller.signal,
          headers: { accept: "application/json", Authorization: `Bearer ${import.meta.env.VITE_TMDB_READ_TOKEN}` },
        });
        if (!response.ok) throw new Error(`TMDB responded ${response.status}`);
        const data = await response.json();
        if (controller.signal.aborted) return;
        setResult((current) => ({
          key,
          items: discoveryItems([...(page > 1 && current.key === key ? current.items : []), ...(Array.isArray(data.results) ? data.results : [])], type),
          page,
          totalPages: Math.max(1, Math.min(Number(data.total_pages) || 1, 500)),
          status: "ready",
        }));
      } catch (error) {
        if (!controller.signal.aborted && error.name !== "AbortError") {
          setResult((current) => ({ ...current, key, status: page === 1 ? "error" : "moreError" }));
        }
      } finally {
        if (!controller.signal.aborted) locked.current = false;
      }
    };
    load();
    return () => controller.abort();
  }, [key, type, genre, sort, page, retryKey]);

  const current = result.key === key;
  const items = current ? result.items : [];
  const loading = !current || result.status === "loading";
  const hasMore = current && result.page < result.totalPages;
  const loadMore = useCallback(() => {
    if (locked.current || !current || result.status !== "ready" || !hasMore) return;
    locked.current = true;
    setRequest({ key, page: result.page + 1 });
  }, [current, result.status, result.page, hasMore, key]);

  return {
    items, loading, hasMore, loadMore,
    loadingMore: current && result.status === "loadingMore",
    error: current && result.status === "error",
    moreError: current && result.status === "moreError",
    retry: () => setRetryKey((value) => value + 1),
  };
}
