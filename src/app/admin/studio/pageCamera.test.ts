// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { createPageCamera } from "./pageCamera";

it("closing the designer gives up a page that is still opening, and leaves no timer behind", async () => {
  vi.useFakeTimers();
  try {
    const camera = createPageCamera();
    const seen = camera.look("/", {} as never, 390, () => "seen");
    await Promise.resolve();
    await Promise.resolve();
    expect(document.querySelector("[data-studio-camera]")).not.toBeNull();
    camera.dispose();
    expect(await seen).toBeNull();
    expect(document.querySelector("[data-studio-camera]")).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  } finally { vi.useRealTimers(); }
});
