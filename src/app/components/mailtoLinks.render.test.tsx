import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { FooterMenu } from "./StoreMenu";
import { ImageBannerSection } from "./SectionComponents";
import { unwrapEmptyLinks } from "../lib/emptyLinks";

describe("storefront mailto links", () => {
  it("renders FooterMenu mailto and bare-email links as native <a href='mailto:...'> without target=_blank", () => {
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(FooterMenu, {
          items: [
            { id: "1", label: "Email us", type: "url", value: "mailto:lyricalmyricalbooks@gmail.com?subject=Open Call" },
            { id: "2", label: "Direct", type: "url", value: "lyricalmyricalbooks@gmail.com" },
            { id: "3", label: "About", type: "page", value: "about" },
          ],
        }),
      ),
    );
    expect(html).toContain('href="mailto:lyricalmyricalbooks@gmail.com?subject=Open%20Call"');
    expect(html).toContain('href="mailto:lyricalmyricalbooks@gmail.com"');
    expect(html).toContain('href="/page/about"');
    expect(html).not.toContain('href="/mailto:');
    expect(html).not.toContain('target="_blank"');
  });

  it("strips target and rel from legacy saved mailto/tel links in page HTML", () => {
    const cleaned = unwrapEmptyLinks(
      '<p><a href="mailto:Lyricalmyricalbooks@gmail.com" rel="noopener noreferrer" target="_blank">Email</a> <a href="https://example.com" target="_blank" rel="noopener noreferrer">Web</a></p>',
    );
    expect(cleaned).toBe(
      '<p><a href="mailto:Lyricalmyricalbooks@gmail.com">Email</a> <a href="https://example.com" target="_blank" rel="noopener noreferrer">Web</a></p>',
    );
  });

  it("renders ImageBannerSection mailto CTAs without target=_blank", () => {
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(ImageBannerSection, {
          settings: {
            heading: "Get in touch",
            ctaText: "Email us",
            ctaUrl: "lyricalmyricalbooks@gmail.com",
          },
          enableAnimations: false,
        }),
      ),
    );
    expect(html).toContain('href="mailto:lyricalmyricalbooks@gmail.com"');
    expect(html).not.toContain('target="_blank"');
  });
});
