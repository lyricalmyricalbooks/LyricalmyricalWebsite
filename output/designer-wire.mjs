import fs from 'node:fs';
import ts from 'typescript';
const root = 'src/app/';
function wire(file, specs, importPath) {
  const path = root + file;
  let src = fs.readFileSync(path, 'utf8');
  if (src.includes('import { regionProps }')) return;
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits = [];
  for (const [id, match, all = false] of specs) {
    const found = [];
    function visit(n) {
      if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && match(n.getText(sf), n.parent.getText(sf))) found.push(n);
      ts.forEachChild(n, visit);
    }
    visit(sf);
    if (!found.length || (!all && found.length !== 1)) throw new Error(`${file} ${id}: ${found.length} matches`);
    for (const n of found) {
      edits.push({ pos: n.tagName.end, text: ` {...regionProps("${id}")}` });
      // A region's own hook takes precedence over older broad click-to-edit hooks.
      for (const a of n.attributes.properties) if (ts.isJsxAttribute(a) && ['data-studio-target', 'data-studio-label'].includes(a.name.getText(sf)))
        edits.push({ pos: a.getStart(sf), end: a.end, text: '' });
    }
  }
  edits.sort((a,b) => b.pos-a.pos).forEach(e => src = src.slice(0,e.pos) + e.text + src.slice(e.end ?? e.pos));
  fs.writeFileSync(path, `import { regionProps } from "${importPath}";\n` + src);
}
const has = text => n => n.includes(text);
const content = (tag, text) => (n, whole) => n.startsWith("<" + tag + " ") && whole.includes(text);
wire('features/site/Wishlist.tsx', [
 ['wishlistHeader', n=>n.startsWith('<header ')], ['wishlistTitle', content('span', '"wishlistTitle"')], ['wishlistCount', content('span', '"wishlistCount"')],
 ['wishlistEmpty', has('className="flex flex-col items-center justify-center py-32')],
 ['wishlistGrid', has('className="max-w-6xl mx-auto')], ['wishlistPhoto', has('relative aspect-[3/4]')],
 ['wishlistActions', has('className="flex items-center gap-2 mt-3"')],
], './storefrontRegions');
wire('features/site/Account.tsx', [
 ['accountLogin', has('glass-card max-w-md')], ['accountIntro', has('className="text-center"')],
 ['accountHeader', n=>n.startsWith('<header ')], ['accountProfile', has('glass-card rounded-[2.5rem]')],
 ['accountVitals', has('className="grid grid-cols-1 md:grid-cols-3')], ['accountSaved', has('to="/wishlist"')],
 ['accountOrders', has('glass-card border border-white/5 rounded-[2rem] p-8 flex flex-col gap-3"')],
 ['accountAddress', has('glass-card border border-white/5 rounded-[2rem] p-8 flex flex-col gap-3 relative')],
 ['accountAddressForm', has('glass-card border border-white/5 rounded-[2.5rem] p-10 animate-in')],
 ['accountHistory', has('glass-card border border-white/5 rounded-[2.5rem] p-10"')],
 ['accountDownloads', has('className="border p-6 rounded-2xl space-y-4"')],
 ['accountShipment', has('className="bg-cyan-950/20')],
 ['accountGlow', n=>n.includes('blur-[120px]') && n.includes('pointer-events-none'), true],
], './storefrontRegions');
wire('features/site/OrderTracking.tsx', [
 ['trackingHeader', n=>n.startsWith('<nav ')], ['trackingForm', has('key="search-form"')],
 ['trackingIntro', has('className="text-center mb-10"')],
 ['trackingSummary', has('bg-white/[0.02] border border-white/5 rounded-[2.5rem] p-10 flex')],
 ['trackingTimeline', has('rounded-[2.5rem] p-12')], ['trackingShipment', has('bg-gradient-to-r from-violet-950/20')],
 ['trackingDownloads', has('bg-violet-900/[0.05]')],
 ['trackingItems', has('className="bg-white/[0.02] border border-white/5 rounded-[2.5rem] p-10"')],
 ['trackingGlow', n=>n.includes('className="fixed') && n.includes('blur-'), true],
], './storefrontRegions');
wire('Checkout.tsx', [
 ['checkoutHeader', n=>n.startsWith('<header ')],
 ['checkoutProgress', has('aria-label={c("coProgressAria")}')],
 ['checkoutForm', n=>n.startsWith('<main ')], ['checkoutSummary', n=>n.startsWith('<aside ')],
 ['checkoutPromise', has('data-studio-label="Promise under Pay button"')],
 ['checkoutSuccess', has('className="relative z-10 flex flex-col items-center max-w-md w-full"')],
 ['checkoutEmpty', has('className="relative z-10 flex flex-col items-center"')],
], './features/site/storefrontRegions');
wire('features/site/SearchOverlay.tsx', [
 ['searchPanel', has('className="w-full max-w-2xl')],
 ['searchPrompt', content('p', 'c("searchPrompt")')], ['searchEmpty', content('p', 'c("searchNoResults"')],
 ['searchPhoto', has('className="w-12 h-16')], ['searchAuthor', has('className="text-[11px] text-white/40 truncate"')],
], './storefrontRegions');
wire('features/site/ReviewsSection.tsx', [
 ['reviewsHeading', n=>n.startsWith('<header ')], ['reviewsList', n=>n.startsWith('<ul ')],
 ['reviewsForm', has('className="border border-white/10 rounded-3xl')],
 ['reviewsReply', has('className="mt-4 border-l-2')],
 ['reviewsGuidance', content('p', 'c("reviewsModerated")')],
], './storefrontRegions');
wire('features/site/NotFoundPage.tsx', [
 ['notFoundPanel', n=>n.startsWith('<main ')], ['notFoundCode', has('className="text-7xl')], ['notFoundHeading', n=>n.startsWith('<h1')],
], './storefrontRegions');
wire('components/ErrorBoundary.tsx', [
 ['errorPanel', has('role="alert"')], ['errorHeading', n=>n.startsWith('<p ')],
], '../features/site/storefrontRegions');
wire('components/BootSplash.tsx', [
 ['loadingArtwork', n=>n.includes('className="absolute'), true], ['loadingTag', n=>n.startsWith('<span') && n.includes('mb-7')],
 ['loadingWordmark', n=>n.startsWith('<p ') && n.includes('text-center')], ['loadingSubtitle', n=>n.startsWith('<p ') && n.includes('mt-5')],
 ['loadingProgress', has('aria-hidden="true"')], ['loadingStatus', n=>n.startsWith('<span') && n.includes('mt-3')],
], '../features/site/storefrontRegions');
wire('components/CookieConsent.tsx', [
 ['cookiePanel', has('role="dialog"')], ['cookieTag', n=>n.startsWith('<p ') && n.includes('mb-3')],
 ['cookieHeading', n=>n.startsWith('<h2')], ['cookieBody', n=>n.startsWith('<p ') && n.includes('mb-5')],
], '../features/site/storefrontRegions');
wire('components/UnderConstructionWall.tsx', [
 ['constructionArtwork', has('pointer-events-none absolute inset-0')], ['constructionPanel', has('relative w-full max-w-[40rem]')],
 ['constructionTag', n=>n.startsWith('<span') && n.includes('inline-block -rotate-2')],
 ['constructionHeading', n=>n.startsWith('<h1')], ['constructionBody', n=>n.startsWith('<p ') && n.includes('max-w-[32rem]')],
 ['constructionFootnote', n=>n.startsWith('<p ') && n.includes('mt-8')],
], '../features/site/storefrontRegions');
