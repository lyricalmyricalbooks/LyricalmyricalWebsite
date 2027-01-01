// How a book looks on Google: the title, words, address and picture a search would show, and the checks on them. One reading of
// the shop's settings and catalog, used by the editor's SEO tab and by the phone app.
import { useEffect, useState } from 'react';
import { adminApi } from './api';
import { loadCatalog } from '../features/site/loadCatalog';
import { resolveProductRoutes } from '../features/site/productRoutes';
import { getCopy } from '../features/site/storeCopy';
import { bookMetadata, defaultBookTitle, seoChecks } from '../lib/bookSeo';
import type { Book } from '../features/site/types';

// Settings + whole catalog, shared by every opening for a minute (it used to reload both each time).
let seoCache: { at: number; promise: Promise<[any, Book[]]> } | null = null;
function loadSeoData(): Promise<[any, Book[]]> {
  if (seoCache && Date.now() - seoCache.at < 60_000) return seoCache.promise;
  const promise = Promise.all([adminApi.getSettings(), loadCatalog((size, cursor) => adminApi.getStorefrontBooks(size, cursor))]) as Promise<[any, Book[]]>;
  seoCache = { at: Date.now(), promise };
  promise.catch(() => { if (seoCache?.promise === promise) seoCache = null; });
  return promise;
}

export function useBookListing(book: Partial<Book>) {
  const [design, setDesign] = useState<any>(null);
  const [catalog, setCatalog] = useState<Book[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    loadSeoData()
      .then(([settings, books]) => { if (!cancelled) { setDesign(settings?.design); setCatalog(books as Book[]); setLoaded(true); } })
      .catch(() => { /* Show pending URL guidance; never pretend the route was verified. */ });
    return () => { cancelled = true; };
  }, []);
  const meta = bookMetadata(book);
  const title = meta.exactTitle ? meta.title : getCopy(design, 'siteTitleFormat', { title: defaultBookTitle(book, (t, author) => getCopy(design, 'seoBookTitleByline', { title: t, author })) || meta.title });
  const description = meta.description || getCopy(design, 'seoBookDescription', { title: book.title || '' });
  const resolved = loaded && book.id ? resolveProductRoutes([...catalog.filter(b => b.id !== book.id), { ...book, id: book.id }]).find(b => b.id === book.id) : null;
  const url = resolved ? new URL(`${import.meta.env.BASE_URL}books/${encodeURIComponent(resolved.slug)}`, window.location.origin).href : '';
  return { design, meta, title, description, url, image: meta.image || design?.shareImageUrl || '', checks: seoChecks(book, title), siteName: getCopy(design, 'siteName') };
}
