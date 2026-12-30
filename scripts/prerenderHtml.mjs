import { safeSlug, decodeSlug } from './routeSafety.mjs';
const decodeXml = value => value.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");

/** Only public content routes; never snapshot customer, admin or checkout state. */
export function routeOutputPath(route) {
  if (route === '/') return 'index.html';
  if (route === '/artists') return 'artists.html';
  if (route === '/links') return 'links.html'; // the Instagram link page, only while it is on (generate-sitemap.mjs)
  const parts = route.split('/');
  if (parts.length !== 3 || !['artists', 'books', 'page', 'collections'].includes(parts[1])) throw new Error(`Unsupported snapshot route: ${route}`);
  const slug = decodeSlug(parts[2]);
  if (!safeSlug(slug)) throw new Error(`Unsafe snapshot route: ${route}`);
  // `<route>.html`, not `<route>/index.html`: GitHub Pages serves /books/x from books/x.html with 200,
  // whereas a folder makes it 301-redirect to /books/x/ — a URL that no longer matches the slash-less
  // canonical, og:url, JSON-LD and sitemap entries. /books/x/ falls through to the 404.html SPA fallback.
  return `${parts[1]}/${slug}.html`;
}

/**
 * The public routes to snapshot. A route whose slug cannot be a file name (free-text book slug such as
 * `Moon: Vol 2`) is skipped with a warning and reported to `onSkip`; it must never abort the deploy.
 */
export function publicRoutes(xml, siteUrl, onSkip = route => console.warn(`::warning::Skipped unsafe public route (not prerendered): ${route}`)) {
  const base = new URL(siteUrl.replace(/\/$/, '') + '/');
  return [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].flatMap(match => {
    const url = new URL(decodeXml(match[1]));
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname) || url.search || url.hash) return [];
    const route = '/' + url.pathname.slice(base.pathname.length).replace(/\/$/, '');
    if (route !== '/' && route !== '/artists' && route !== '/links' && !/^\/(artists|books|page|collections)\/[^/]+$/.test(route)) return [];
    try { routeOutputPath(route); } catch { onSkip(route); return []; }
    return [route];
  }))];
}

/** Runs inside the rendering browser. Serialize DOM only, never storage/window state. */
export function captureDocument({ template, publicUrl, localOrigin }) {
  const root = document.getElementById('root');
  if (!root?.textContent?.trim() || document.querySelector('vite-error-overlay')) throw new Error('Cannot snapshot an empty or failed storefront');
  const pageSlug = new URL(publicUrl).pathname.split('/page/')[1];
  if (pageSlug && document.querySelector('[data-seo-page]')?.getAttribute('data-seo-page') !== decodeURIComponent(pageSlug)) throw new Error('Cannot snapshot an unfinished custom page');
  const collectionSlug = new URL(publicUrl).pathname.split('/collections/')[1];
  if (collectionSlug && document.querySelector('[data-seo-collection]')?.getAttribute('data-seo-collection') !== decodeURIComponent(collectionSlug)) throw new Error('Cannot snapshot an unfinished collection');
  if (new URL(publicUrl).pathname.replace(/\/$/, '').endsWith('/artists') && document.querySelector('[data-seo-artists]')?.getAttribute('data-seo-artists') !== 'ready') {
    throw new Error('Cannot snapshot an unfinished artists directory');
  }
  const clone = document.documentElement.cloneNode(true);
  // Stripe injects private frames outside React. Never replay the build browser's session.
  clone.querySelectorAll('iframe[name^="__privateStripe"], iframe[src^="https://js.stripe.com/"]').forEach(frame => frame.remove());
  clone.classList.remove('lm-photo-first'); // set and cleared by index.html's own script
  const original = new DOMParser().parseFromString(template, 'text/html');
  // Runtime scripts are not data. Reuse only scripts shipped in the app shell, and
  // the current page's JSON-LD; avoid duplicating third-party script side effects.
  clone.querySelectorAll('script').forEach(script => {
    if (script.id !== 'seo-jsonld-page' || script.type !== 'application/ld+json') script.remove();
  });
  original.querySelectorAll('script:not([type="application/ld+json"])').forEach(script => {
    const copy = script.cloneNode(true);
    const head = clone.querySelector('head');
    // `data-head`: has to run before the page's pictures are read (the main photo first on book pages), and before the
    // stylesheets, which would hold it up.
    if (head && script.hasAttribute('data-head')) head.insertBefore(copy, head.querySelector('link[rel="stylesheet"], style'));
    else clone.querySelector('body').appendChild(copy);
  });
  clone.querySelectorAll('*').forEach(element => {
    for (const attribute of [...element.attributes]) {
      if (/^on/i.test(attribute.name)) element.removeAttribute(attribute.name);
      else if (attribute.value.includes(localOrigin)) {
        // Code and styles the app asked for while rendering stay on whatever address serves the page. Pinned to the
        // shop's own domain, the default Firebase address (which only redirects there) would load them cross-origin
        // and the browser would block the lazy chunks (no CORS header).
        const fetched = (element.localName === 'link' && /modulepreload|preload|stylesheet/.test(element.getAttribute('rel') || '') && attribute.name === 'href')
          || (element.localName === 'script' && attribute.name === 'src');
        element.setAttribute(attribute.name, attribute.value.replaceAll(localOrigin, fetched ? '' : new URL(publicUrl).origin));
      }
    }
  });
  // Google Fonts stylesheets must not hold up the first paint of the snapshot (each is a round trip to
  // fonts.googleapis.com before anything shows). They are fetched at once and applied when they arrive;
  // The house fonts use optional to avoid late layout shifts. Duplicates are dropped.
  const fontLinks = new Map();
  clone.querySelectorAll('link[href^="https://fonts.googleapis.com/"]').forEach(link => {
    if (!/stylesheet|preload/.test(link.getAttribute('rel') || '')) return;
    const href = link.getAttribute('href');
    const kept = fontLinks.get(href);
    if (kept) {
      if (link.id && !kept.id) kept.id = link.id;
      link.remove();
      return;
    }
    fontLinks.set(href, link);
    link.setAttribute('rel', 'preload');
    link.setAttribute('as', 'style');
    link.setAttribute('onload', "this.onload=null;this.rel='stylesheet'");
  });
  // Book photos fade in once loaded (MainSite SkeletonImage). The saved page must show them straight away
  // rather than as the grey placeholder it had while the snapshot was taken.
  clone.querySelectorAll('[data-fm-skeleton]').forEach(element => element.remove());
  clone.querySelectorAll('img[data-fm-fade]').forEach(img => {
    img.classList.remove('opacity-0');
    img.classList.add('opacity-100');
  });
  // The book page's thumbnail strip sizes its thumbnails from the width it measured in this browser (ThumbStrip:
  // data-fill, --thumb-cols, --thumb-h). Saved, that would give a phone the build's row of 5 tall slivers until
  // the app re-measured (3 a row there), moving everything under the photo. The saved page keeps the strip's own
  // CSS layout instead (productPageStyle.ts), which the app's first render draws too before it measures.
  clone.querySelectorAll('.fm-pdp-rail[data-fill]').forEach(rail => {
    rail.removeAttribute('data-fill');
    rail.removeAttribute('data-last-row');
    rail.style.removeProperty('--thumb-cols');
    rail.style.removeProperty('--thumb-h');
    if (!rail.getAttribute('style')?.trim()) rail.removeAttribute('style');
  });
  // Deduplicate modulepreload links and ensure local CSS stylesheets load before any JS modulepreload tags
  // so crawlers (e.g. Googlebot) always style the page even under tight per-page resource budgets.
  const head = clone.querySelector('head');
  if (head) {
    const seenPreloads = new Set();
    head.querySelectorAll('link[rel="modulepreload"]').forEach(link => {
      const href = link.getAttribute('href') || '';
      // Firebase loads on first use (vite.config.ts keeps it out of index.html's early set too). The running app adds
      // these hints while the page is captured; saved, they made Firebase compete with the main photo on a phone.
      const startsFirebase = /\/(firebase|index\.esm|firestoreLite|bloom_blob)[^/]*$/.test(href);
      if (!href || startsFirebase || seenPreloads.has(href)) link.remove();
      else seenPreloads.add(href);
    });
    const firstPreload = head.querySelector('link[rel="modulepreload"]');
    if (firstPreload) {
      head.querySelectorAll('link[rel="stylesheet"]').forEach(link => {
        const href = link.getAttribute('href') || '';
        if (!href.startsWith('https://fonts.googleapis.com/')) {
          head.insertBefore(link, firstPreload);
        }
      });
    }
  }
  let canonical = clone.querySelector('link[rel="canonical"]');
  if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; clone.querySelector('head').appendChild(canonical); }
  canonical.setAttribute('href', publicUrl);
  const og = clone.querySelector('meta[property="og:url"]');
  if (og) og.setAttribute('content', publicUrl);
  clone.querySelectorAll('script[type="application/ld+json"]').forEach(script => {
    script.textContent = script.textContent.replaceAll(localOrigin, new URL(publicUrl).origin).replace(/</g, '\\u003c');
  });
  // Hint the browser to fetch the page's primary hero/cover image immediately during HTML parsing (Core Web Vitals LCP).
  const lcpImg = clone.querySelector('img[fetchpriority="high"]');
  const lcpSrc = lcpImg?.getAttribute('src')?.trim() || '';
  if (lcpSrc && !lcpSrc.startsWith('data:')) {
    const head = clone.querySelector('head');
    const alreadyPreloaded = [...(head?.querySelectorAll('link[rel="preload"][as="image"]') || [])].some(l => l.getAttribute('href') === lcpSrc);
    if (head && !alreadyPreloaded) {
      const preload = document.createElement('link');
      preload.setAttribute('rel', 'preload');
      preload.setAttribute('as', 'image');
      preload.setAttribute('href', lcpSrc);
      preload.setAttribute('fetchpriority', 'high');
      const srcset = lcpImg.getAttribute('srcset');
      const sizes = lcpImg.getAttribute('sizes');
      if (srcset) preload.setAttribute('imagesrcset', srcset);
      if (sizes) preload.setAttribute('imagesizes', sizes);
      head.appendChild(preload);
    }
  }
  return '<!DOCTYPE html>\n' + clone.outerHTML;
}
