export const HOME_GENRES = [
  { id: 28, name: "Action" },
  { id: 878, name: "Sci-Fi" },
  { id: 53, name: "Thriller" },
  { id: 35, name: "Comedy" },
  { id: 18, name: "Drama" },
  { id: 16, name: "Animation" },
];

export function parseGenre(value) {
  return /^\d+$/.test(value || "") && Number.isSafeInteger(Number(value)) && Number(value) > 0
    ? Number(value)
    : null;
}

/** Keep discovery shelves resilient to malformed, adult, or repeated entries. */
export function discoveryItems(items, type) {
  const seen = new Set();
  return (Array.isArray(items) ? items : []).filter((item) => {
    if (!item?.id || item.adult || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  }).map((item) => ({ ...item, media_type: type }));
}

export function genreArtwork(items) {
  const used = new Set();
  return HOME_GENRES.map((genre) => {
    const matches = items.filter((item) => !item.adult && item.backdrop_path && item.genre_ids?.includes(genre.id));
    const image = matches.find((item) => !used.has(item.id)) || matches[0];
    if (image) used.add(image.id);
    return { ...genre, image: image?.backdrop_path || null };
  });
}

export function seriesSpotlight(items) {
  const candidates = items.filter((item) => !item.adult && item.backdrop_path && item.overview);
  return candidates.find((item) => item.genre_ids?.includes(10765)) || candidates[0] || null;
}
