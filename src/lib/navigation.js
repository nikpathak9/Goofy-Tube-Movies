/** Keep a collection selected while viewing one of its titles or trailers. */
export function navigationSection(pathname) {
  if (pathname === "/") return "home";
  const type = pathname.match(/^\/(?:browse|details|watch)\/(movie|tv)(?:\/|$)/)?.[1];
  return type === "movie" ? "movies" : type === "tv" ? "series" : null;
}
