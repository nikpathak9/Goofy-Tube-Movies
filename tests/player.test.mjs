import assert from "node:assert/strict";
import test from "node:test";
import { allowsPlayerShortcut, formatTime } from "../src/lib/player.js";

test("player time labels handle unavailable duration and long trailers", () => {
  for (const value of [undefined, NaN, Infinity, -10, 0]) assert.equal(formatTime(value), "0:00");
  assert.equal(formatTime(48.9), "0:48");
  assert.equal(formatTime(178), "2:58");
  assert.equal(formatTime(3661), "1:01:01");
});

test("player shortcuts do not hijack search, browser commands, or native controls", () => {
  assert.equal(allowsPlayerShortcut({ target: { closest: () => null } }), true);
  for (const modifier of ["metaKey", "ctrlKey", "altKey", "defaultPrevented", "isComposing"]) assert.equal(allowsPlayerShortcut({ [modifier]: true }), false);
  assert.equal(allowsPlayerShortcut({ target: { closest: () => ({ tagName: "BUTTON" }) } }), false);
});
