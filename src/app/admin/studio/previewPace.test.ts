import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPreviewPace, REST_MS } from "./previewPace";

describe("the page follows a change as it is made", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const now = () => Date.now();

  it("draws while a slider is still moving, not only after it stops", () => {
    const draw = vi.fn(), pace = createPreviewPace(draw, now);
    for (let i = 0; i < 100; i++) { pace.ask(); vi.advanceTimersByTime(10); }
    expect(draw.mock.calls.length).toBeGreaterThan(15);
  });
  it("draws the last change", () => {
    let value = 0, drawn = -1;
    const pace = createPreviewPace(() => { drawn = value; }, now);
    for (value = 1; value < 9; value++) { pace.ask(); vi.advanceTimersByTime(7); }
    value = 9; pace.ask(); vi.advanceTimersByTime(REST_MS * 3);
    expect(drawn).toBe(9);
  });
  it("rests at least as long as a slow redraw took", () => {
    const draw = vi.fn(() => { vi.setSystemTime(Date.now() + 300); }), pace = createPreviewPace(draw, now);
    pace.ask(); vi.advanceTimersByTime(5);
    pace.ask(); vi.advanceTimersByTime(250);
    expect(draw).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(100);
    expect(draw).toHaveBeenCalledTimes(2);
  });
  it("draws nothing once the designer is closed, and again when it is back", () => {
    const draw = vi.fn(), pace = createPreviewPace(draw, now);
    pace.ask(); pace.stop(); vi.advanceTimersByTime(500);
    expect(draw).not.toHaveBeenCalled();
    pace.start(); pace.ask(); vi.advanceTimersByTime(5);
    expect(draw).toHaveBeenCalledTimes(1);
  });
});
