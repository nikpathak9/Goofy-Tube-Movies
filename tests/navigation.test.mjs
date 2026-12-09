import assert from "node:assert/strict";
import test from "node:test";
import { navigationSection } from "../src/lib/navigation.js";

test("collection navigation remains selected on details and player routes", () => {
  for (const page of ["browse", "details", "watch"]) {
    assert.equal(navigationSection(`/${page}/movie/693134`), "movies");
    assert.equal(navigationSection(`/${page}/tv/66732`), "series");
  }
  assert.equal(navigationSection("/browse/movie"), "movies");
  assert.equal(navigationSection("/browse/tv"), "series");
});

test("home and unrelated pages do not falsely select a collection", () => {
  assert.equal(navigationSection("/"), "home");
  for (const path of ["/search", "/profile", "/signin", "/browse/movies", "/details/tv-extra/1", "/details/person/1"]) {
    assert.equal(navigationSection(path), null);
  }
});
