// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { captureDocument } from './prerenderHtml.mjs';

// index.html holds a book page's thumbnails back until its main photo is in (docs/agent-notes/site.md).
const shell = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = shell.match(/<script data-head>([\s\S]*?)<\/script>/)![1];
const held = () => document.documentElement.classList.contains('lm-photo-first');
const open = (path: string) => { history.replaceState(null, '', path); new Function(script)(); };
const page = '<div class="fm-pdp-frame"><img id="main" fetchpriority="high"><img id="next" loading="lazy"></div><button class="fm-pdp-thumb"><img id="thumb"></button>';

describe('main photo first on book pages', () => {
  beforeEach(() => { vi.useFakeTimers(); document.documentElement.className = ''; document.body.innerHTML = page; });
  it('waits for the main photo, not for another picture', () => {
    open('/books/a');
    expect(held()).toBe(true);
    document.getElementById('thumb')!.dispatchEvent(new Event('load'));
    expect(held()).toBe(true);
    document.getElementById('main')!.dispatchEvent(new Event('load'));
    expect(held()).toBe(false);
  });
  it.each([
    ['the main photo fails', () => document.getElementById('main')!.dispatchEvent(new Event('error'))],
    ['the page has loaded', () => window.dispatchEvent(new Event('load'))],
    ['the shopper touches the page', () => window.dispatchEvent(new Event('pointerdown'))],
    ['ten seconds pass', () => vi.advanceTimersByTime(10_000)],
  ])('never leaves the other photos out: %s', (_, happen) => {
    open('/books/a'); expect(held()).toBe(true); happen(); expect(held()).toBe(false);
  });
  it.each(['/', '/books', '/artists', '/admin'])('does nothing on %s', (path) => { open(path); expect(held()).toBe(false); });
  it('stays in the head of the saved page, above its styles, and the saved page is never held', () => {
    document.head.innerHTML = '<meta charset="utf-8"><title>Book</title><style>a{}</style><link rel="canonical" href="http://localhost/books/a"><meta property="og:url" content="http://localhost/books/a"><script type="application/ld+json" id="seo-jsonld-page">{"url":"http://localhost/books/a"}</script>';
    document.body.innerHTML = '<div id="root"><h1>Saved book title</h1><a href="/books/b">Next book</a></div>';
    document.documentElement.className = 'lm-photo-first';
    const html = captureDocument({ template: `<html><head><script data-head>${script}</script></head><body><script type="module" src="/a.js"></script></body></html>`, publicUrl: 'https://example.com/books/a', localOrigin: 'http://localhost' });
    const saved = new DOMParser().parseFromString(html, 'text/html');
    expect(saved.documentElement.classList.contains('lm-photo-first')).toBe(false);
    const order = [...saved.head.children].map((el) => (el.hasAttribute('data-head') ? 'hold' : el.tagName));
    expect(order.indexOf('hold')).toBeGreaterThan(order.indexOf('META'));
    expect(order.indexOf('hold')).toBeLessThan(order.indexOf('STYLE'));
    expect(saved.body.querySelector('script[data-head]')).toBeNull();
  });
});
