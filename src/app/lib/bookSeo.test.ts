import { describe, expect, it } from 'vitest';
import { autoBookSeo, splitPress, bookCreators, creatorLinks, creatorPeople, namesCreator, bookMetadata, bookStructuredData, defaultBookTitle, breadcrumbData, infoPageStructuredData, infoPageType, canonicalUrl, collectionStructuredData, artistStructuredData, artistsDirectoryStructuredData, isbn13, ratingData, seoChecks, fittingTitle, leadSentences, seoTopicList, siteStructuredData, snippet, profileLinks, alternateNameList, returnPolicyData, languageCodes } from './bookSeo';
const book = { id: 'one', title: 'Photo book', description: '<p>Art &amp; photography.</p>', retailPrice: 24, stockLevel: 0, status: 'published', slug: 'photo-book', metaTitle: 'An artist’s photo book', metaDescription: 'A unique collection of photographs.', seoImage: 'https://example.com/share.jpg' };
describe('book search metadata', () => {
  it('uses saved search fields and sharing image', () => {
    expect(bookMetadata(book)).toMatchObject({ title: book.metaTitle, description: book.metaDescription, image: book.seoImage, exactTitle: true });
  });
  it('falls back to clean catalog text without changing the catalog', () => {
    expect(bookMetadata({ ...book, metaTitle: '', metaDescription: '', seoImage: '' }).description).toBe('Art & photography.');
    expect(book.description).toBe('<p>Art &amp; photography.</p>');
  });
  it('strips tracking parameters and fragments from canonical URLs', () => {
    expect(canonicalUrl('https://example.com/shop/books/one?utm_source=x#reviews')).toBe('https://example.com/shop/books/one');
  });
  it('names the slash-less URL for content routes reached with a trailing slash, but keeps the home slash', () => {
    expect(canonicalUrl('https://example.com/shop/books/one/')).toBe('https://example.com/shop/books/one');
    expect(canonicalUrl('https://example.com/shop/page/about/?x=1')).toBe('https://example.com/shop/page/about');
    expect(canonicalUrl('https://example.com/shop/collections/art/')).toBe('https://example.com/shop/collections/art');
    expect(canonicalUrl('https://example.com/shop/artists/')).toBe('https://example.com/shop/artists');
    expect(canonicalUrl('https://example.com/shop/artists/ian-willms/')).toBe('https://example.com/shop/artists/ian-willms');
    expect(canonicalUrl('https://example.com/shop/')).toBe('https://example.com/shop/');
  });
  it('emits Product and Book markup using the displayed currency and price', () => {
    const data = bookStructuredData(book, { currency: 'EUR', price: 19.2, url: 'https://example.com/shop/books/one' });
    expect(data['@type']).toEqual(['Product', 'Book']);
    expect(data.offers).toMatchObject({ priceCurrency: 'EUR', price: '19.20', availability: 'https://schema.org/OutOfStock' });
    expect(data.description).toBe('Art & photography.');
    expect(data.aggregateRating).toBeUndefined();
  });
  it('supports backorders and variant availability without inventing stock', () => {
    const options = { currency: 'CAD', price: 24, url: 'https://example.com/books/one' };
    expect(bookStructuredData({ ...book, onBackorder: true }, options).offers.availability).toBe('https://schema.org/BackOrder');
    expect(bookStructuredData({ ...book, variants: [{ stock: 2 }, { stock: 0 }] }, options).offers.availability).toBe('https://schema.org/InStock');
  });
  it('resolves relative cover images to absolute URLs for crawlers', () => {
    const data = bookStructuredData({ ...book, seoImage: '', photos: [{ url: '/shop/cover.jpg' }] }, { currency: 'CAD', price: 24, url: 'https://example.com/shop/books/one' });
    expect(data.image).toEqual(['https://example.com/shop/cover.jpg']);
  });
  it('flags missing content and draft visibility with actionable checks', () => {
    const checks = seoChecks({ ...book, description: '', metaDescription: '', status: 'draft' });
    expect(checks.find(c => c.id === 'description')?.ok).toBe(false);
    expect(checks.find(c => c.id === 'published')?.ok).toBe(false);
  });
  it('adds star ratings only from real reviews and marks new copies sold by the shop', () => {
    const options = { currency: 'CAD', price: 24, url: 'https://example.com/books/one', seller: 'Lyricalmyrical Books' };
    const reviews = [
      { authorName: 'Ana', rating: 5, title: 'Lovely', body: '<p>Beautiful prints.</p>', createdAt: '2026-09-01T10:00:00Z' },
      { authorName: 'Ben', rating: 4, body: 'Great paper.' },
      { authorName: '', rating: 3, body: 'No name, counted but not quoted.' },
      { authorName: 'Bad', rating: 9, body: 'Out of range is ignored.' },
    ];
    const data: any = bookStructuredData(book, { ...options, reviews });
    expect(data.aggregateRating).toMatchObject({ ratingValue: 4, reviewCount: 3, bestRating: 5 });
    expect(data.review).toHaveLength(2);
    expect(data.review[0]).toMatchObject({ author: { name: 'Ana' }, name: 'Lovely', reviewBody: 'Beautiful prints.', datePublished: '2026-09-01' });
    expect(data.offers).toMatchObject({ itemCondition: 'https://schema.org/NewCondition', seller: { name: 'Lyricalmyrical Books' } });
    expect(bookStructuredData(book, { ...options, reviews: [] }).aggregateRating).toBeUndefined();
    expect(ratingData([{ authorName: 'A', rating: 5 }])).not.toHaveProperty('review');
  });
  it('builds breadcrumb trails with clean absolute URLs', () => {
    const data = breadcrumbData([{ name: 'Shop', url: 'https://example.com/shop/' }, { name: '', url: 'https://example.com/x' }, { name: 'Altrove', url: 'https://example.com/shop/books/altrove?utm=1' }]);
    expect(data.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Shop', item: 'https://example.com/shop/' },
      { '@type': 'ListItem', position: 2, name: 'Altrove', item: 'https://example.com/shop/books/altrove' },
    ]);
  });
  it('describes a category as a list of its books', () => {
    const books = Array.from({ length: 35 }, (_, i) => ({ name: `Book ${i}`, url: `https://example.com/shop/books/b${i}`, image: i === 0 ? '/shop/c.jpg' : undefined }));
    const data: any = collectionStructuredData({ name: 'Photography', description: '<b>Photo</b> books', url: 'https://example.com/shop/collections/photography', books });
    expect(data['@type']).toBe('CollectionPage');
    expect(data.description).toBe('Photo books');
    expect(data.mainEntity.itemListElement).toHaveLength(30);
    expect(data.mainEntity.itemListElement[0]).toMatchObject({ position: 1, item: { '@type': 'Book', '@id': 'https://example.com/shop/books/b0#book', name: 'Book 0', image: 'https://example.com/shop/c.jpg' } });
  });
  it('links the shop and website and keeps only https profile links', () => {
    const [org, site]: any[] = siteStructuredData({ name: 'Lyricalmyrical Books', url: 'https://example.com/shop/', logo: '/shop/logo.png', sameAs: ['https://instagram.com/x', '', 'javascript:alert(1)', 42] });
    expect(org).toMatchObject({ '@type': 'BookStore', '@id': 'https://example.com/shop/#organization', logo: 'https://example.com/shop/logo.png', sameAs: ['https://instagram.com/x'] });
    expect(site).toMatchObject({ '@type': 'WebSite', publisher: { '@id': 'https://example.com/shop/#organization' } });
    expect(org.knowsAbout).toBeUndefined();
  });
  it('adds other profiles, the contact email and the town (never the street) to the shop', () => {
    expect(profileLinks('https://www.goodreads.com/x\nhttp://old.example.com, https://bsky.app/profile/y https://www.goodreads.com/x\nnot a link')).toEqual(['https://www.goodreads.com/x', 'https://bsky.app/profile/y']);
    expect(profileLinks(undefined)).toEqual([]);
    const [org]: any[] = siteStructuredData({ name: 'Shop', url: 'https://example.com/', sameAs: ['https://instagram.com/x', 'https://instagram.com/x', 'https://bsky.app/profile/y'], email: 'hello@example.com', area: { city: 'Toronto', region: 'Ontario', country: 'Canada' } });
    expect(org.sameAs).toEqual(['https://instagram.com/x', 'https://bsky.app/profile/y']);
    expect(org.email).toBe('hello@example.com');
    expect(org.address).toEqual({ '@type': 'PostalAddress', addressLocality: 'Toronto', addressRegion: 'Ontario', addressCountry: 'Canada' });
    const [bare]: any[] = siteStructuredData({ name: 'Shop', url: 'https://example.com/', email: 'not an email', area: {} });
    expect(bare.email).toBeUndefined();
    expect(bare.address).toBeUndefined();
  });
  it('gives the book language as codes', () => {
    expect(languageCodes('Italian, English')).toEqual(['it', 'en']);
    expect(languageCodes('English')).toBe('en');
    expect(languageCodes('it / en')).toEqual(['it', 'en']);
    expect(languageCodes('Friulian')).toBe('Friulian');
    expect(languageCodes('')).toBeUndefined();
    const data: any = bookStructuredData({ ...book, language: 'Italian, English' } as any, { currency: 'CAD', price: 24, url: 'https://example.com/books/one' });
    expect(data.inLanguage).toEqual(['it', 'en']);
  });
  it('ties a credited artist to their page on the shop by @id', () => {
    const credited: any = { ...book, subtitle: 'Ian Willms, Guest Writer', creatorLinks: [{ name: 'Ian Willms', url: 'https://ianwillms.com' }] };
    const artistUrl = (name: string) => name === 'Ian Willms' ? 'https://example.com/artists/ian-willms' : undefined;
    const data: any = bookStructuredData(credited, { currency: 'CAD', price: 24, url: 'https://example.com/books/one', artistUrl });
    expect(data.author[0]).toEqual({ '@id': 'https://example.com/artists/ian-willms#person', '@type': 'Person', name: 'Ian Willms', url: 'https://ianwillms.com/', sameAs: ['https://ianwillms.com/'] });
    expect(data.author[1]).toEqual({ '@type': 'Person', name: 'Guest Writer' });
    expect(bookStructuredData(credited, { currency: 'CAD', price: 24, url: 'https://example.com/books/one' }).author[0]['@id']).toBeUndefined();
  });
  it('gives the shop and website its other names, and the shop-wide returns rule', () => {
    expect(alternateNameList('Lyricalmyrical, lyricalmyrical books\nLyrical Myrical Books, Lyricalmyrical', 'Lyricalmyrical Books')).toEqual(['Lyricalmyrical', 'Lyrical Myrical Books']);
    expect(alternateNameList('', 'Shop')).toEqual([]);
    const policy = returnPolicyData('0', 'CA');
    const [org, site]: any[] = siteStructuredData({ name: 'Shop', url: 'https://example.com/', alternateNames: ['Shoppe'], returnPolicy: policy });
    expect(org.alternateName).toEqual(['Shoppe']);
    expect(site.alternateName).toEqual(['Shoppe']);
    expect(org.hasMerchantReturnPolicy).toEqual({ '@type': 'MerchantReturnPolicy', applicableCountry: 'CA', returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted' });
    const [bare, bareSite]: any[] = siteStructuredData({ name: 'Shop', url: 'https://example.com/', alternateNames: [], returnPolicy: null });
    expect(bare.alternateName).toBeUndefined();
    expect(bareSite.alternateName).toBeUndefined();
    expect(bare.hasMerchantReturnPolicy).toBeUndefined();
  });
  it('ties a book to the shop by @id when the shop published it, and keeps co-publishers by name', () => {
    const opts = { currency: 'CAD', price: 24, url: 'https://example.com/books/one', seller: 'Lyricalmyrical Books', shopUrl: 'https://example.com/' };
    const own: any = bookStructuredData({ ...book, publisher: 'Lyricalmyrical' } as any, opts);
    expect(own.publisher).toEqual({ '@type': 'Organization', '@id': 'https://example.com/#organization', url: 'https://example.com/', name: 'Lyricalmyrical' });
    expect(own.offers.seller).toMatchObject({ '@id': 'https://example.com/#organization', name: 'Lyricalmyrical Books' });
    expect((bookStructuredData({ ...book, publisher: 'Lyricalmyrical Books (Toronto)' } as any, opts) as any).publisher['@id']).toBe('https://example.com/#organization');
    expect((bookStructuredData({ ...book, publisher: 'Other Press' } as any, opts) as any).publisher).toEqual({ '@type': 'Organization', name: 'Other Press' });
    expect((bookStructuredData({ ...book, publisher: 'Lyricalmyrical Books' } as any, { ...opts, shopUrl: undefined }) as any).publisher).toEqual({ '@type': 'Organization', name: 'Lyricalmyrical Books' });
  });
  it('lists what the shop publishes as knowsAbout, trimmed and without repeats', () => {
    expect(seoTopicList(" Art books, Photography books,, art books ,Artists' books\nZines")).toEqual(['Art books', 'Photography books', "Artists' books", 'Zines']);
    expect(seoTopicList('')).toEqual([]);
    const [org]: any[] = siteStructuredData({ name: 'Shop', url: 'https://example.com/', topics: ['Art books', 'Photobooks'] });
    expect(org.knowsAbout).toEqual(['Art books', 'Photobooks']);
  });
  it('cuts long fallback descriptions at a word boundary but keeps custom ones exact', () => {
    const long = 'Photographs '.repeat(20).trim();
    const meta = bookMetadata({ ...book, metaDescription: '', description: long });
    expect(meta.description.length).toBeLessThanOrEqual(160);
    expect(meta.description.endsWith('Photographs…')).toBe(true);
    expect(snippet('Short text.')).toBe('Short text.');
    const custom = 'x'.repeat(200);
    expect(bookMetadata({ ...book, metaDescription: custom }).description).toBe(custom);
  });
  it('adds only the edition facts the catalog holds, with a validated ISBN-13 as GTIN', () => {
    expect(isbn13('978-0-306-40615-7')).toBe('9780306406157');
    expect(isbn13('978-0-306-40615-8')).toBe('');
    expect(isbn13('0306406152')).toBe('');
    const data = bookStructuredData({ ...book, isbn: '978-0-306-40615-7', format: 'Hardcover', pageCount: 128, publishDate: '2025-04-01T00:00:00Z', edition: 'First edition' }, { currency: 'CAD', price: 24, url: 'https://example.com/books/one' });
    expect(data).toMatchObject({ gtin13: '9780306406157', bookFormat: 'https://schema.org/Hardcover', numberOfPages: 128, datePublished: '2025-04-01', bookEdition: 'First edition' });
    const bare = bookStructuredData({ ...book, isbn: 'pending', pageCount: 0, format: 'Print' }, { currency: 'CAD', price: 24, url: 'https://example.com/books/one' });
    for (const key of ['gtin13', 'bookFormat', 'numberOfPages', 'datePublished', 'bookEdition']) expect(bare).not.toHaveProperty(key);
  });
  it('includes the sharing image in product images without duplicates', () => {
    const data = bookStructuredData({ ...book, photos: [{ url: 'https://example.com/share.jpg' }, { url: '/back.jpg' }] }, { currency: 'CAD', price: 24, url: 'https://example.com/books/one' });
    expect(data.image).toEqual(['https://example.com/share.jpg', 'https://example.com/back.jpg']);
  });
});

describe('search listing auto-fill', () => {
  it('takes whole opening sentences, or cuts one long sentence on a word', () => {
    expect(leadSentences('One. Two words. ' + 'Long sentence '.repeat(20) + 'end.', 40)).toBe('One. Two words.');
    expect(leadSentences('word '.repeat(60), 30).endsWith('…')).toBe(true);
    expect(leadSentences('')).toBe('');
  });
  it('never ends a sentence at an abbreviation followed by a lower-case word or number ("b. 1985", "e.g. a")', () => {
    expect(leadSentences('By Ian Willms. Ian Willms (b. 1985) is a photographer. ' + 'More '.repeat(40), 80)).toBe('By Ian Willms. Ian Willms (b. 1985) is a photographer.');
    expect(leadSentences('Photobooks by Ian Willms: The Hound. Ian Willms (b. 1985) is a Canadian photographer and a member of Panos Pictures, one of the leading agencies.', 100)).toBe('Photobooks by Ian Willms: The Hound.');
  });
  it('picks the first title that fits with the format', () => {
    expect(fittingTitle(['A very long title that will never fit inside sixty characters at all', 'Short'])).toBe('Short');
    expect(fittingTitle(['x'.repeat(70)]).length).toBeLessThanOrEqual(60);
  });
  it('writes a book title with author and shop name when they fit', () => {
    const seo = autoBookSeo({ title: 'Night Songs', authorName: 'A. Poet', description: '<p>Poems about the city at night. Second sentence here.</p>' }, 'Lyricalmyrical Books');
    expect(seo).toEqual({ metaTitle: 'Night Songs by A. Poet — Lyricalmyrical Books', metaDescription: 'Poems about the city at night. Second sentence here.' });
    const long = autoBookSeo({ title: 'An Extremely Long Title For A Collection Of Poems', authorName: 'Someone Else' }, 'Lyricalmyrical Books');
    // With the author it would be 65 characters, so the plain title is used.
    expect(long.metaTitle).toBe('An Extremely Long Title For A Collection Of Poems');
  });
  it('describes a book with no description from its real facts only', () => {
    expect(autoBookSeo({ title: 'Zine', format: 'paperback', pageCount: 32, publisher: 'Lyricalmyrical' }).metaDescription)
      .toBe('Zine. Paperback, 32 pages. Published by Lyricalmyrical.');
    expect(autoBookSeo({ title: '' })).toEqual({ metaTitle: '', metaDescription: '' });
  });
});

describe('book creators from Author / contributors', () => {
  const byline = (title: string, author: string) => `${title} by ${author}`;
  it('reads the contributors box, splits lists and skips group credits', () => {
    expect(bookCreators({ subtitle: 'Ian Willms' })).toEqual(['Ian Willms']);
    expect(bookCreators({ subtitle: 'Zoe Moss, Lucia Bellemare & Ana Ruiz' })).toEqual(['Zoe Moss', 'Lucia Bellemare', 'Ana Ruiz']);
    expect(bookCreators({ subtitle: 'Various artists' })).toEqual([]);
    expect(bookCreators({ subtitle: 'AA.VV.' })).toEqual([]);
    expect(bookCreators({ subtitle: 'Subverso Magazines x Lyricalmyrical Books' })).toEqual([]);
    expect(bookCreators({ authorName: 'A. Poet' })).toEqual(['A. Poet']);
    expect(bookCreators({})).toEqual([]);
  });
  it('names the creators in Book JSON-LD when there is no legacy authorName', () => {
    const data: any = bookStructuredData({ id: 'h', title: 'The Hound', subtitle: 'Ian Willms', price: 65 } as any, { currency: 'CAD', price: 65, url: 'https://shop.test/books/the-hound' });
    expect(data.author).toEqual([{ '@type': 'Person', name: 'Ian Willms' }]);
    const group: any = bookStructuredData({ id: 'c', title: 'Collections #1', subtitle: 'Various artists', price: 65 } as any, { currency: 'CAD', price: 65, url: 'https://shop.test/books/c' });
    expect(group).not.toHaveProperty('author');
  });
  it('titles a book "Title by Author" only while it stays short', () => {
    expect(defaultBookTitle({ title: 'The Hound', subtitle: 'Ian Willms' }, byline)).toBe('The Hound by Ian Willms');
    expect(defaultBookTitle({ title: 'Collections #1', subtitle: 'Various artists' }, byline)).toBe('Collections #1');
    expect(defaultBookTitle({ title: 'A Rather Long Photobook Title Indeed', subtitle: 'Someone With A Long Name' }, byline)).toBe('A Rather Long Photobook Title Indeed');
    expect(defaultBookTitle({ title: 'Untitled' }, byline)).toBe('Untitled');
  });
  it('auto-fill uses the contributors box too', () => {
    expect(autoBookSeo({ title: 'The Hound', subtitle: 'Ian Willms' }, 'Lyricalmyrical Books').metaTitle).toBe('The Hound by Ian Willms — Lyricalmyrical Books');
  });
});

describe('artist links', () => {
  const hound: any = { id: 'h', title: 'The Hound', subtitle: 'Ian Willms', retailPrice: 60, stockLevel: 3, status: 'published',
    creatorLinks: [{ name: 'ian willms', url: 'https://www.ianwillms.com' }, { name: '', url: 'https://x.com' }, { name: 'Bad', url: 'javascript:alert(1)' }, { name: 'Panos', url: 'https://www.panos.co.uk/' }] };
  it('keeps only named http(s) links', () => {
    expect(creatorLinks(hound)).toEqual([{ name: 'ian willms', url: 'https://www.ianwillms.com/' }, { name: 'Panos', url: 'https://www.panos.co.uk/' }]);
    expect(creatorLinks({ creatorLinks: 'nope' } as any)).toEqual([]);
  });
  it('gives the credited artist their website and other links as contributors', () => {
    const people = creatorPeople(hound);
    expect(people.authors).toEqual([{ '@type': 'Person', name: 'Ian Willms', url: 'https://www.ianwillms.com/', sameAs: ['https://www.ianwillms.com/'] }]);
    expect(people.contributors.map(p => p.name)).toEqual(['Panos']);
    const data: any = bookStructuredData(hound, { currency: 'CAD', price: 60, url: 'https://example.com/books/the-hound' });
    expect(data.author[0].sameAs).toEqual(['https://www.ianwillms.com/']);
    expect(data.contributor[0].url).toBe('https://www.panos.co.uk/');
    expect(bookStructuredData({ ...hound, creatorLinks: [] }, { currency: 'CAD', price: 60, url: 'https://e.com/b' }).author).toEqual([{ '@type': 'Person', name: 'Ian Willms' }]);
  });
  it('checks the listing names the artist and has their website', () => {
    expect(namesCreator('Oltre il Tempo by Isabella Tortolà', 'Isabella Tortola')).toBe(true);
    const checks = seoChecks({ ...hound, metaTitle: 'The Hound', metaDescription: 'A photobook about a bus.', creatorLinks: [] });
    expect(checks.find(c => c.id === 'creator')?.ok).toBe(false);
    expect(checks.find(c => c.id === 'creatorLink')?.ok).toBe(false);
    const done = seoChecks({ ...hound, metaTitle: 'The Hound by Ian Willms' });
    expect(done.find(c => c.id === 'creator')?.ok).toBe(true);
    expect(done.find(c => c.id === 'creatorLink')?.ok).toBe(true);
    expect(seoChecks({ ...hound, subtitle: 'Various artists' }).some(c => c.id === 'creator')).toBe(false);
  });
});

describe('press links at the top of a description', () => {
  const pressed = { ...book, metaTitle: '', metaDescription: '', seoImage: '', title: 'The Hound', isbn: '', description: 'Press: [Macleans Magazine article](https://macleans.ca/culture/hound/)\n               [Musee Magazine](https://museemagazine.com/hound)\n\n"What began a century ago as a commuting service for iron miners, has become a ubiquitous presence on the highway." -Ian Willms', photos: [{ url: 'https://example.com/cover.jpg', altText: 'Front cover of The Hound with a route map.' }] };
  const opts = { currency: 'CAD', price: 70, url: 'https://shop.test/books/the-hound' };
  it('splits the opening Press paragraph into article links', () => {
    expect(splitPress(pressed.description)).toEqual({
      body: '"What began a century ago as a commuting service for iron miners, has become a ubiquitous presence on the highway." -Ian Willms',
      press: [{ name: 'Macleans Magazine article', url: 'https://macleans.ca/culture/hound/' }, { name: 'Musee Magazine', url: 'https://museemagazine.com/hound' }],
    });
  });
  it('leaves descriptions without a Press opening as they are', () => {
    const text = 'A book about press freedom.\n\nPress: later mention';
    expect(splitPress(text)).toEqual({ body: text, press: [] });
  });
  it('starts the search summary and structured data with the book, and lists the coverage as subjectOf', () => {
    expect(bookMetadata(pressed).description.startsWith('"What began')).toBe(true);
    expect(autoBookSeo(pressed).metaDescription.startsWith('"What began')).toBe(true);
    const data = bookStructuredData(pressed as any, opts) as any;
    expect(data.description.startsWith('"What began')).toBe(true);
    expect(data.subjectOf).toEqual([
      { '@type': 'CreativeWork', name: 'Macleans Magazine article', url: 'https://macleans.ca/culture/hound/' },
      { '@type': 'CreativeWork', name: 'Musee Magazine', url: 'https://museemagazine.com/hound' },
    ]);
    expect((bookStructuredData(book as any, opts) as any).subjectOf).toBeUndefined();
  });
  it('describes the share picture with the cover photo’s alt text, not a custom share image', () => {
    expect(bookMetadata(pressed).imageAlt).toBe('Front cover of The Hound with a route map.');
    expect(bookMetadata({ ...pressed, seoImage: 'https://example.com/share.jpg' }).imageAlt).toBe('');
  });
});

describe('info page structured data', () => {
  it('types About as the page about the shop, Contact as its contact page, the rest (History too) as web pages', () => {
    expect(infoPageType('about')).toBe('AboutPage');
    expect(infoPageType('history-of-lyricalmyrical')).toBe('WebPage');
    expect(infoPageType('contact')).toBe('ContactPage');
    for (const slug of ['policy-returns', 'open-call', 'stockists', 'aboutness', 'contacts-list', '']) expect(infoPageType(slug), slug).toBe('WebPage');
  });

  it('joins the page to the home page shop and website by @id', () => {
    const data = infoPageStructuredData({ slug: 'about', name: 'About', url: 'https://example.com/page/about?x=1', siteUrl: 'https://example.com/', description: '  Toronto publisher. ' });
    expect(data).toEqual({
      '@context': 'https://schema.org', '@type': 'AboutPage', '@id': 'https://example.com/page/about#webpage', url: 'https://example.com/page/about',
      name: 'About', description: 'Toronto publisher.', isPartOf: { '@id': 'https://example.com/#website' },
      publisher: { '@id': 'https://example.com/#organization' }, about: { '@id': 'https://example.com/#organization' },
    });
    const plain = infoPageStructuredData({ slug: 'policy-terms', name: 'Terms', url: 'https://example.com/page/policy-terms', siteUrl: 'https://example.com/' });
    expect(plain['@type']).toBe('WebPage');
    expect(plain).not.toHaveProperty('about');
    expect(plain).not.toHaveProperty('description');
  });
});

describe('multi-variant offers and graph links', () => {
  it('emits AggregateOffer when a book has 2+ priced editions', () => {
    const data: any = bookStructuredData(book, {
      currency: 'CAD',
      price: 45,
      url: 'https://example.com/books/one',
      seller: 'Lyricalmyrical Books',
      shopUrl: 'https://example.com/',
      variantOffers: [
        { name: 'Softcover', price: 45, availability: 'https://schema.org/OutOfStock', sku: 'B-SC' },
        { name: 'Signed Hardcover', price: 95, availability: 'https://schema.org/InStock', sku: 'B-HC' },
      ],
    });
    expect(data.offers).toMatchObject({
      '@type': 'AggregateOffer',
      priceCurrency: 'CAD',
      lowPrice: '45.00',
      highPrice: '95.00',
      offerCount: 2,
      availability: 'https://schema.org/InStock',
    });
    expect(data.offers.offers).toHaveLength(2);
    expect(data.offers.offers[1]).toMatchObject({ name: 'Signed Hardcover', price: '95.00', sku: 'B-HC', seller: { '@id': 'https://example.com/#organization' } });
  });

  it('links artist directory, artist profile, and collection schemas to #website and #organization', () => {
    const dir: any = artistsDirectoryStructuredData({
      name: 'Artists',
      description: 'Our artists.',
      url: 'https://example.com/artists/',
      siteUrl: 'https://example.com/',
      artists: [{ name: 'Ian Willms', url: 'https://example.com/artists/ian-willms/', image: '/a.jpg' }],
    });
    expect(dir).toMatchObject({
      '@type': 'CollectionPage',
      url: 'https://example.com/artists',
      isPartOf: { '@id': 'https://example.com/#website' },
      publisher: { '@id': 'https://example.com/#organization' },
    });
    expect(dir.mainEntity.itemListElement[0].item).toMatchObject({ '@type': 'Person', '@id': 'https://example.com/artists/ian-willms#person', image: 'https://example.com/a.jpg' });

    const profile: any = artistStructuredData({
      name: 'Ian Willms',
      url: 'https://example.com/artists/ian-willms',
      siteUrl: 'https://example.com/',
      books: [{ name: 'The Hound', url: 'https://example.com/books/the-hound' }],
    });
    expect(profile.isPartOf).toEqual({ '@id': 'https://example.com/#website' });
    expect(profile.publisher).toEqual({ '@id': 'https://example.com/#organization' });
    expect(profile.mentions[0].creator['@id']).toBe(profile.mainEntity['@id']);
    expect(profile.mentions[0]['@id']).toBe('https://example.com/books/the-hound#book');

    const col: any = collectionStructuredData({
      name: 'Books',
      url: 'https://example.com/collections/books',
      siteUrl: 'https://example.com/',
      books: [],
    });
    expect(col.isPartOf).toEqual({ '@id': 'https://example.com/#website' });
  });
});
