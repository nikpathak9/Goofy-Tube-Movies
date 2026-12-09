import { test } from "node:test";
import assert from "node:assert/strict";
import { browseQuery, browseRequest } from "../src/lib/browse.js";

test("genre and rating filters are preserved on subsequent pages", () => {
  const query = browseQuery("movie", 878, "vote_average.desc", 3);
  assert.equal(query.get("page"), "3");
  assert.equal(query.get("with_genres"), "878");
  assert.equal(query.get("vote_count.gte"), "200");
  assert.equal(query.get("include_adult"), "false");
});

test("newest sorting uses the correct date field for each media type", () => {
  assert.equal(browseQuery("movie", null, "primary_release_date.desc", 1).get("sort_by"), "primary_release_date.desc");
  assert.equal(browseQuery("tv", null, "primary_release_date.desc", 1).get("sort_by"), "first_air_date.desc");
});

test("unsupported sorts safely use popularity", () => {
  assert.equal(browseQuery("tv", null, "invalid", 1).get("sort_by"), "popularity.desc");
  assert.equal(browseQuery("tv", null, "popularity.desc", 1).has("with_genres"), false);
});

test("filter changes start at page one rather than requesting the previous page", () => {
  const request = { key: "movie:all:popularity.desc", page: 5 };
  assert.equal(browseRequest("movie:all:popularity.desc", request), 5);
  assert.equal(browseRequest("movie:878:popularity.desc", request), 1);
  assert.equal(browseRequest("tv:all:popularity.desc", request), 1);
  assert.equal(browseRequest("movie:all:vote_average.desc", request), 1);
});
