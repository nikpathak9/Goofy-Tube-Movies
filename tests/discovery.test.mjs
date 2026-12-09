import { test } from "node:test";
import assert from "node:assert/strict";
import { discoveryItems, genreArtwork, parseGenre, seriesSpotlight } from "../src/lib/discovery.js";

test("browse genre links accept only positive safe IDs", () => {
  assert.equal(parseGenre("878"), 878);
  for (const value of [null, "", "0", "-1", "1.5", "NaN", "53&other=1", "999999999999999999999"]) assert.equal(parseGenre(value), null);
});

test("discovery shelves reject missing, duplicate and adult content", () => {
  const original = [{ id: 1, title: "One" }, null, { id: 1 }, { id: 2, adult: true }, { title: "Missing" }, { id: 3 }];
  const result = discoveryItems(original, "movie");
  assert.deepEqual(result.map((item) => item.id), [1, 3]);
  assert.equal(result[0].media_type, "movie");
  assert.equal(original[0].media_type, undefined);
  assert.deepEqual(discoveryItems(null, "tv"), []);
});

test("genre artwork uses matching genres and distinct artwork when possible", () => {
  const result = genreArtwork([
    { id: 1, genre_ids: [28, 878], backdrop_path: "/one.jpg" },
    { id: 2, genre_ids: [878], backdrop_path: "/two.jpg" },
    { id: 3, genre_ids: [35], backdrop_path: "/adult.jpg", adult: true },
  ]);
  assert.equal(result.find((genre) => genre.id === 28).image, "/one.jpg");
  assert.equal(result.find((genre) => genre.id === 878).image, "/two.jpg");
  assert.equal(result.find((genre) => genre.id === 35).image, null);
  assert.equal(result.length, 6);
});

test("spotlight chooses an illustrated series and gracefully handles missing data", () => {
  const drama = { id: 1, backdrop_path: "/drama.jpg", overview: "Drama" };
  const fantasy = { id: 2, backdrop_path: "/fantasy.jpg", overview: "Fantasy", genre_ids: [10765] };
  assert.equal(seriesSpotlight([drama, fantasy]), fantasy);
  assert.equal(seriesSpotlight([drama]), drama);
  assert.equal(seriesSpotlight([{ id: 3 }, { ...fantasy, adult: true }]), null);
});
