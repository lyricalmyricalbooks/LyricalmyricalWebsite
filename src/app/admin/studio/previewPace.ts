// When the page being designed is redrawn while the owner is still changing something (dragging a slider, picking a colour,
// typing in a box). It used to wait for a pause, so nothing moved until they let go. Now it redraws right away and again
// as they go, resting after each redraw at least as long as it took: a slow computer gets fewer redraws, never a frozen panel.
// Pure apart from its timers.

/** The shortest rest between two redraws, ms: about the screen's own pace. */
export const REST_MS = 32;

export function createPreviewPace(draw: () => void, now: () => number = () => performance.now()) {
  let timer: ReturnType<typeof setTimeout> | undefined, restUntil = 0, drawing = false, again = false, over = false;
  const plan = () => { timer = setTimeout(run, Math.max(0, restUntil - now())); };
  const run = () => {
    timer = undefined; again = false; drawing = true;
    const start = now();
    try { draw(); } finally {
      // The storefront draws in turns of its own that are already queued: two turns later it is done, on this same thread.
      setTimeout(() => setTimeout(() => {
        drawing = false;
        if (over) return;
        restUntil = now() + Math.max(REST_MS, now() - start);
        if (again) plan();
      }));
    }
  };
  return {
    /** Something changed: redraw as soon as the last redraw has had its rest. The newest state is what gets drawn. */
    ask() { if (drawing) again = true; else if (timer === undefined) plan(); },
    stop() { over = true; clearTimeout(timer); timer = undefined; },
    /** After `stop` (React runs effects twice in development). */
    start() { over = false; },
  };
}
