// What every kind of section shares: its own colours, type and spacing, buttons, links and photos.
import { m } from "motion/react";
import { backgroundImageValue } from "../features/site/backgroundSources";
import { phonePhoto } from "../features/site/mediaRef";
import { ResponsiveImage } from "./ResponsiveImage";
import { imageFilterCss, imageObjectPositionFromFocal, textGradientStyle } from "./sectionStyleHelpers";

export function AnimationContainer({ children, enabled, delay = 0, className }: any) {
  if (!enabled) return children;
  return (
    <m.div
      className={className}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-100px" }}
      transition={{ duration: 0.8, delay, ease: [0.215, 0.61, 0.355, 1] }}
    >
      {children}
    </m.div>
  );
}

// Blocks can be hidden from the editor's outline tree without deleting them.
export function visibleBlocks(list: any[]): any[] {
  return (list || []).filter((b: any) => !b?.hidden);
}

export function blockEditAttrs(block: any, idx: number) {
  const id = block?.id || `block-${idx}`;
  return { "data-fm-block": id, "data-block-id": id };
}

export function hStyle(s: any) {
  return {
    ...(s.headingColor && { color: s.headingColor }),
    ...(s.headingSize && { fontSize: `${s.headingSize}px` }),
    ...(s.headingWeight && { fontWeight: s.headingWeight }),
    ...(s.textTransform && { textTransform: s.textTransform }),
    ...(s.letterSpacingOverride != null && s.letterSpacingOverride !== 0 && { letterSpacing: `${s.letterSpacingOverride}em` }),
    ...(s.lineHeightOverride != null && { lineHeight: s.lineHeightOverride }),
    // Gradient wins over solid headingColor when both are configured.
    ...textGradientStyle(s.headingGradientFrom, s.headingGradientTo),
  };
}

/** How words written in the editor look: headings, lists, links, quotes and pictures. */
export const HTML_WORDS = `[&_p]:mb-6 [&_h1]:text-4xl [&_h1]:font-black [&_h1]:mb-8 [&_h1]:mt-12 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:mb-5 [&_h2]:mt-10
      [&_h3]:text-xl [&_h3]:font-bold [&_h3]:mb-4 [&_h3]:mt-8 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-6 [&_li]:mb-2
      [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-6 [&_strong]:font-bold [&_em]:italic [&_img]:my-8 [&_img]:max-w-full
      [&_a]:underline [&_a]:underline-offset-4 [&_a]:text-[var(--accent)] [&_a]:hover:opacity-80
      [&_blockquote]:border-l-4 [&_blockquote]:border-current/20 [&_blockquote]:pl-6 [&_blockquote]:italic [&_blockquote]:opacity-80 [&_blockquote]:my-8
      [&_h4]:text-lg [&_h4]:font-bold [&_h4]:mb-3 [&_h4]:mt-6 [&_s]:line-through [&_img]:inline-block [&_img]:h-auto
      [&_.ql-size-small]:text-[0.8em] [&_.ql-size-large]:text-[1.35em] [&_.ql-size-huge]:text-[1.85em]
      [&_.ql-font-serif]:font-serif [&_.ql-font-monospace]:font-mono
      [&_code]:font-mono [&_code]:text-[0.9em] [&_code]:bg-current/10 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded
      [&_pre]:font-mono [&_pre]:text-sm [&_pre]:bg-current/10 [&_pre]:p-4 [&_pre]:overflow-x-auto [&_pre]:my-6 [&_pre]:rounded
      [&_sub]:text-[0.75em] [&_sub]:align-sub [&_sup]:text-[0.75em] [&_sup]:align-super
      [&_ul[data-checked=true]]:list-none [&_ul[data-checked=false]]:list-none
      [&_.ql-align-center]:text-center [&_.ql-align-right]:text-right [&_.ql-align-justify]:text-justify
      [&_.ql-indent-1]:pl-8 [&_.ql-indent-2]:pl-16 [&_.ql-indent-3]:pl-24 [&_.ql-indent-4]:pl-32
      [&_iframe]:w-full [&_iframe]:aspect-video [&_iframe]:my-8 [&_iframe]:border-0
      [&_hr]:my-10 [&_hr]:border-0 [&_hr]:border-t [&_hr]:border-current/20`;

export function bStyle(s: any) {
  return {
    ...(s.bodyColor && { color: s.bodyColor }),
    ...(s.lineHeightOverride != null && { lineHeight: s.lineHeightOverride }),
  };
}

export function aClass(s: any) {
  return s.align === "left" ? "text-left" : s.align === "right" ? "text-right" : "text-center";
}

// Background: gradient > solid color > image > nothing
export function bgStyle(s: any): Record<string, any> {
  if (s.bgGradientFrom && s.bgGradientTo) {
    return { background: `linear-gradient(${s.bgGradientDir || "to bottom"}, ${s.bgGradientFrom}, ${s.bgGradientTo})` };
  }
  if (s.bgColor) return { backgroundColor: s.bgColor };
  // Only one gradient end set: show it as a solid colour instead of nothing.
  if (s.bgGradientFrom || s.bgGradientTo) return { backgroundColor: s.bgGradientFrom || s.bgGradientTo };
  if (s.bgImageUrl) {
    return {
      // Library pictures read a screen-sized copy from --fm-bg-img (features/site/backgroundSources.ts).
      backgroundImage: backgroundImageValue(s),
      backgroundSize: s.bgImageSize || "cover",
      backgroundPosition: s.bgImagePosition || "center",
      backgroundRepeat: "no-repeat",
    };
  }
  return {};
}

// Spacing overrides (applied to the inner content container)
export function spacingStyle(s: any) {
  return {
    ...(s.paddingTop != null && { paddingTop: `${s.paddingTop}px` }),
    ...(s.paddingBottom != null && { paddingBottom: `${s.paddingBottom}px` }),
    ...(s.paddingLeft != null && { paddingLeft: `${s.paddingLeft}px` }),
    ...(s.paddingRight != null && { paddingRight: `${s.paddingRight}px` }),
  };
}

// Container max-width: section setting (containerWidth) > content field (maxWidth) > default
export const MW_MAP: Record<string, string> = {
  xs: "max-w-2xl",  narrow: "max-w-2xl",
  sm: "max-w-4xl",  normal: "max-w-4xl",
  md: "max-w-5xl",
  lg: "max-w-6xl",  wide: "max-w-6xl",
  xl: "max-w-7xl",
  full: "max-w-none",
  /** As wide as the page's own words and the header: `lineUpCss` in sectionRender.tsx gives the width. */
  page: "fm-line-up",
};

export function mw(s: any, fallback = "max-w-7xl"): string {
  return MW_MAP[s.containerWidth] || MW_MAP[s.maxWidth] || fallback;
}

// Button overrides (spread on top of default button style)
export function btnS(s: any): Record<string, any> {
  const r: Record<string, any> = {};
  const st = s.btnStyle;
  if (st === "outline") {
    r.backgroundColor = "transparent";
    r.border = `1.5px solid ${s.btnBg || "currentColor"}`;
    r.color = s.btnText || s.btnBg || undefined;
  } else if (st === "ghost") {
    r.backgroundColor = "transparent";
    r.border = "none";
    r.color = s.btnText || s.btnBg || undefined;
  } else {
    if (s.btnBg) r.backgroundColor = s.btnBg;
    if (s.btnText) r.color = s.btnText;
  }
  if (s.btnRadius != null) r.borderRadius = `${s.btnRadius}px`;
  if (s.btnUppercase != null) r.textTransform = s.btnUppercase ? "uppercase" : "none";
  return r;
}

/** The hero button's link as the browser follows it: outside links as typed, shop paths under the site's sub-path. */
export function normalizeHref(url: unknown): string {
  const u = String(url || "").trim();
  if (!u) return "";
  if (/^mailto:/i.test(u)) return u.replace(/ /g, "%20");
  if (/^[^\s@/:\\]+@[^\s@/:\\]+\.[^\s@/:\\]+(\?.*)?$/i.test(u)) return `mailto:${u.replace(/ /g, "%20")}`;
  return u;
}

export function heroCtaHref(url: unknown): string | undefined {
  const u = normalizeHref(url);
  if (!u) return undefined;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(u)) return u;
  const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  return u.startsWith("/") ? base + u : u;
}

// ──────────────────────────────
// Styled image — applies the optional per-field image style companion keys
// (`${fieldKey}__fit`, `__focalX`/`__focalY`, `__filter`, `__overlayColor`/
// `__overlayOpacity`, `__hoverZoom`) written by the editor's "Image style"
// panel (ThemeEditorExtensions.tsx `ImageStyleControls`). `settings` is
// whichever record owns the field — section settings for a section-level
// `imageUrl`, or the block/slide object for a block-level one. Renders a
// plain, behavior-preserving `<img>` (wrapped in a sizing div) when none of
// the companion keys are set.
// ──────────────────────────────
export function StyledImage({ src, alt = "", settings, fieldKey, className = "", imgClassName = "", loading, decoding, fetchPriority, sizes }: any) {
  if (!src) return null;
  const s = settings || {};
  const k = (suffix: string) => `${fieldKey}__${suffix}`;
  const fit = s[k("fit")] || "cover";
  const filter = imageFilterCss(s[k("filter")]);
  const objectPosition = imageObjectPositionFromFocal(s[k("focalX")], s[k("focalY")]);
  const overlayColor = s[k("overlayColor")];
  const overlayOpacity = s[k("overlayOpacity")] ?? 0;
  const hoverZoom = !!s[k("hoverZoom")];

  return (
    <div className={`relative w-full h-full ${hoverZoom ? "group overflow-hidden" : ""} ${className}`}>
      <ResponsiveImage
        src={src}
        media={s[k("media")]}
        phone={phonePhoto(s, fieldKey)}
        sizes={sizes}
        alt={alt}
        loading={loading}
        decoding={decoding}
        fetchPriority={fetchPriority}
        className={`w-full h-full ${hoverZoom ? "transition-transform duration-500 group-hover:scale-110" : ""} ${imgClassName}`}
        style={{ objectFit: fit, objectPosition, ...(filter ? { filter } : {}) }}
      />
      {overlayColor && overlayOpacity > 0 && (
        <div className="absolute inset-0 pointer-events-none" style={{ backgroundColor: overlayColor, opacity: overlayOpacity }} />
      )}
    </div>
  );
}

export const inStudioPreview = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("preview") === "true";

/** Empty sections show a "how to fill me" sample only in the Studio preview — shoppers never see sample content. */
export const sampleInPreview = <T,>(items: T[], sample: T[]): T[] => (items.length ? items : inStudioPreview() ? sample : []);

export const sampleHtml = (html: string | undefined, sample: string) => html || (inStudioPreview() ? sample : "");

/**
 * Links typed in Studio ("/page/news", "/?catalog=true") are paths within the shop,
 * which lives under a sub-path on GitHub Pages; a raw href would leave the site.
 */
export function siteHref(url: string | undefined | null): string | undefined {
  // No link set: no href at all, so the button/card renders the same but isn't a dead "#" jump to the top.
  const u = normalizeHref(url);
  if (!u) return undefined;
  if (/^(mailto:|tel:)/i.test(u)) return u;
  if (!u.startsWith("/") || u.startsWith("//")) return u;
  const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  return keepPreviewParam(base + u);
}

/** Site-relative links keep ?preview=true so a Studio preview never reloads into the live design. */
export function keepPreviewParam(href: string) {
  if (typeof window === "undefined" || new URLSearchParams(window.location.search).get("preview") !== "true") return href;
  try {
    const next = new URL(href, window.location.href);
    if (next.origin !== window.location.origin) return href;
    next.searchParams.set("preview", "true");
    return next.pathname + next.search + next.hash;
  } catch { return href; }
}

export const productSlug = (book: any) => book?.slug || book?.title?.toLowerCase?.().replace(/[^a-z0-9]+/g, "-");
// Book cards are real links (search engines follow only <a href>, so the home page passes its weight to the books);
// a plain click still opens the book inside the app through the section's own handler.
export const bookHref = (book: any) => `${import.meta.env.BASE_URL}books/${encodeURIComponent(productSlug(book) || book?.id || "")}`;
export const openInApp = (open: () => void) => (e: any) => {
  e.stopPropagation(); // the card around a title link must not open the book a second time
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab/window: let the browser follow the link
  e.preventDefault();
  open();
};

/** A link to another website opens beside the shop. */
export const newTabAttrs = (url: unknown) => (/^https?:\/\//i.test(String(url || "")) ? { target: "_blank", rel: "noopener" } : {});
