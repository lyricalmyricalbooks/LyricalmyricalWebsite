// @vitest-environment jsdom
import { describe, expect, it, afterEach, vi } from "vitest";
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { StaticRouter } from "react-router";
import { CurrencyProvider } from "../CurrencyContext";
import { CartProvider } from "../CartContext";
import { PhotomontageSection } from "./SectionComponents";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function mount(node: any) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(h(StaticRouter, { location: "/" }, h(CurrencyProvider, null, h(CartProvider, null, node))));
  });
  return container;
}

const sampleItems = [
  { id: "p1", imageUrl: "https://example.com/1.jpg", alt: "Photo one" },
  { id: "p2", imageUrl: "https://example.com/2.jpg", alt: "Photo two" },
  { id: "p3", imageUrl: "https://example.com/3.jpg", alt: "Photo three" },
];

afterEach(() => {
  if (root) {
    act(() => root!.unmount());
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
  vi.useRealTimers();
  window.history.replaceState(null, "", "/");
});

describe("PhotomontageSection", () => {
  it("renders nothing on the live storefront when no images or copy are configured", () => {
    const el = mount(h(PhotomontageSection, { settings: { items: [{ id: "1", imageUrl: "" }] } }));
    expect(el.querySelector("section")).toBeNull();
  });

  it("renders a Studio preview placeholder when no images are set in preview mode", () => {
    window.history.replaceState(null, "", "/?preview=true");
    const el = mount(h(PhotomontageSection, { settings: { items: [{ id: "1", imageUrl: "" }] } }));
    expect(el.textContent).toContain("Add photos in the Photomontage blocks");
  });

  it("renders crossfade mode with B&W filter, bottom fade, and advances slides on timer", () => {
    vi.useFakeTimers();
    const el = mount(
      h(PhotomontageSection, {
        settings: {
          mode: "crossfade",
          filter: "bw",
          fadeToBg: true,
          intervalSeconds: 3,
          items: sampleItems,
        },
        enableAnimations: true,
      })
    );
    const slides = el.querySelectorAll('[data-montage-mode="crossfade"] > div');
    expect(slides.length).toBe(3);
    expect(slides[0].getAttribute("aria-hidden")).toBe("false");
    expect(slides[1].getAttribute("aria-hidden")).toBe("true");
    expect(el.querySelector('[data-montage-fade="true"]')).toBeTruthy();
    expect(el.innerHTML).toContain("grayscale(1)");

    act(() => {
      vi.advanceTimersByTime(3100);
    });
    expect(slides[0].getAttribute("aria-hidden")).toBe("true");
    expect(slides[1].getAttribute("aria-hidden")).toBe("false");
  });

  it("does not auto-advance crossfade slides when enableAnimations is false", () => {
    vi.useFakeTimers();
    const el = mount(
      h(PhotomontageSection, {
        settings: {
          mode: "crossfade",
          intervalSeconds: 2,
          items: sampleItems,
        },
        enableAnimations: false,
      })
    );
    const slides = el.querySelectorAll('[data-montage-mode="crossfade"] > div');
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(slides[0].getAttribute("aria-hidden")).toBe("false");
    expect(slides[1].getAttribute("aria-hidden")).toBe("true");
  });

  it("renders horizontal filmstrip mode with configured gap", () => {
    const el = mount(
      h(PhotomontageSection, {
        settings: {
          mode: "strip",
          gap: 8,
          items: sampleItems,
        },
      })
    );
    const strip = el.querySelector('[data-montage-mode="strip"]') as HTMLElement;
    expect(strip).toBeTruthy();
    expect(strip.style.gap).toBe("8px");
    expect(strip.querySelectorAll("img").length).toBe(3);
  });

  it("renders editorial split mode with primary and secondary frames", () => {
    const el = mount(
      h(PhotomontageSection, {
        settings: {
          mode: "split",
          items: sampleItems,
        },
      })
    );
    const split = el.querySelector('[data-montage-mode="split"]') as HTMLElement;
    expect(split).toBeTruthy();
    expect(split.querySelectorAll("img").length).toBe(3);
  });

  it("renders optional overlay copy and CTA only when populated", () => {
    const el = mount(
      h(PhotomontageSection, {
        settings: { mode: "crossfade", items: sampleItems },
      })
    );
    expect(el.querySelector("h1")).toBeNull();
    act(() => {
      root!.render(
        h(
          StaticRouter,
          { location: "/" },
          h(
            CurrencyProvider,
            null,
            h(
              CartProvider,
              null,
              h(PhotomontageSection, {
                settings: {
                  mode: "crossfade",
                  items: sampleItems,
                  title: "NEW ARRIVALS",
                  ctaText: "BROWSE",
                  ctaUrl: "#shop",
                },
              })
            )
          )
        )
      );
    });
    expect(el.querySelector("h1")?.textContent).toBe("NEW ARRIVALS");
    expect(el.querySelector('a[href="#shop"]')?.textContent).toBe("BROWSE");
  });
});
