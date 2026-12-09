import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceCarousel, heroHasInteraction } from "../src/lib/carousel.js";
import { previewEmbedUrl } from "../src/lib/youtube.js";

test("pause preserves elapsed time, then resumes from the remainder", () => {
  assert.deepEqual(advanceCarousel(4000, 1000, 7000, true), { elapsed: 4000, advance: false });
  assert.deepEqual(advanceCarousel(4000, 250, 7000, false), { elapsed: 4250, advance: false });
});

test("progress reaches 100 percent before advancing and resets on the next frame", () => {
  assert.deepEqual(advanceCarousel(6990, 16, 7000, false), { elapsed: 7000, advance: false });
  assert.deepEqual(advanceCarousel(7000, 16, 7000, false), { elapsed: 0, advance: true });
});

test("hover reflects current DOM state, and pointer focus does not latch the pause", () => {
  let hovered = true;
  const hero = { matches: () => hovered, contains: () => true };
  const button = { matches: () => false };
  assert.equal(heroHasInteraction(hero, button), true);
  hovered = false;
  assert.equal(heroHasInteraction(hero, button), false);
});

test("keyboard focus pauses only while focus remains inside the hero", () => {
  let inside = true;
  const hero = { matches: () => false, contains: () => inside };
  const button = { matches: () => true };
  assert.equal(heroHasInteraction(hero, button), true);
  inside = false;
  assert.equal(heroHasInteraction(hero, button), false);
  assert.equal(heroHasInteraction(null, null), false);
});

test("preview embeds hide controls and wait for the API before autoplay", () => {
  const url = new URL(previewEmbedUrl("preview-key", { autoplay: false }));
  assert.equal(url.searchParams.get("controls"), "0");
  assert.equal(url.searchParams.get("autoplay"), "0");
  assert.equal(url.searchParams.get("mute"), "1");
  assert.equal(url.searchParams.get("playsinline"), "1");
  assert.equal(url.searchParams.get("enablejsapi"), "1");
  assert.equal(url.searchParams.has("modestbranding"), false);
});
