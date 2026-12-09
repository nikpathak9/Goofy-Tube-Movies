export const BROWSE_SORTS = [
  ["popularity.desc", "Popular"],
  ["vote_average.desc", "Top rated"],
  ["primary_release_date.desc", "Newest"],
];

export function browseQuery(type, genre, sort, page) {
  const validSort = BROWSE_SORTS.some(([value]) => value === sort) ? sort : "popularity.desc";
  const params = new URLSearchParams({
    language: "en-US", page: String(page), include_adult: "false",
    sort_by: type === "tv" && validSort === "primary_release_date.desc" ? "first_air_date.desc" : validSort,
  });
  if (genre) params.set("with_genres", String(genre));
  if (validSort === "vote_average.desc") params.set("vote_count.gte", "200");
  return params;
}

export function browseRequest(queryKey, request) {
  return request.key === queryKey ? request.page : 1;
}
