/** Query current DOM state so a missed leave/blur cannot latch autoplay off. */
export function heroHasInteraction(hero, activeElement) {
  if (!hero) return false;
  const hovered = hero.matches(":hover");
  // Clicking a button leaves it focused. Only keyboard focus should keep
  // autoplay paused once the pointer has left the hero.
  const keyboardFocused = hero.contains(activeElement) && activeElement?.matches(":focus-visible");
  return Boolean(hovered || keyboardFocused);
}

export function advanceCarousel(elapsed, delta, duration, paused) {
  if (paused) return { elapsed, advance: false };
  // Paint a full progress bar for one frame before advancing the slide.
  if (elapsed >= duration) return { elapsed: 0, advance: true };
  return { elapsed: Math.min(duration, elapsed + Math.max(0, delta)), advance: false };
}
