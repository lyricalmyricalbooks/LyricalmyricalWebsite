// The link page (/links): one page for the shop's Instagram bio. The owner builds it at Promote › Link page
// (admin/linkpage/); the rules are in shared/linkPage.ts and what each card shows right now in linkCards.ts. No website
// menu or footer: only the shop's name (which opens the shop) and the cards. While it is off, a visitor lands on the
// home page, never on an error; the Studio preview and the admin's phone always draw it.
import { useEffect, useMemo, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { Link, Navigate } from "react-router";
import { useCurrency } from "../../../CurrencyContext";
import { PartPage } from "../../../components/PageStack";
import { countLinkTap, countLinkVisit } from "../../../lib/linkPageTap";
import { useSEO } from "../../../lib/seo";
import { inEditorPreview } from "../../../lib/trackingGuard";
import { cardsShownOn, cleanLinkPage, starterLinkPage, type LinkCard } from "../../../../shared/linkPage";
import { cardCreator } from "../cardCreator";
import { accessibleText } from "../colorSchemes";
import { responsiveSource } from "../mediaRef";
import { photoSrcSet, smallPhotoUrl } from "../photoSources";
import { getCopy } from "../storeCopy";
import { StorefrontThemeStyle } from "../StorefrontThemeStyle";
import { breakableTitle } from "../titleBreaks";
import { useSiteData } from "../useSiteData";
import { bookLink, cardBooks, isSoldOut, linkedBook, opensSomething, plainAddress } from "./linkCards";
import { LinkSignup } from "./LinkSignup";
import { LINK_CSS } from "./linkStyle";

const TOP_SIZES = "(max-width: 480px) calc(100vw - 36px), 444px";

/** A link that stays in the shop, or one that opens another website (in a new tab) or an email. */
function To({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  if (to.startsWith("/")) return <Link to={to} className={className}>{children}</Link>;
  return <a href={to} className={className} {...(to.startsWith("https:") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{children}</a>;
}

export default function LinkPage() {
  const { settings, books, pages, loading, fresh, loadError } = useSiteData();
  const preview = inEditorPreview();
  const saved = (settings as any)?.linkPage;
  const page = useMemo(() => (saved ? cleanLinkPage(saved) : preview ? starterLinkPage(pages) : null), [saved, preview, pages]);
  const on = !!page && (page.on || preview);
  useEffect(() => { if (on && !loading) countLinkVisit(); }, [on, loading]);

  // The admin's phone waits for this before it hands over the page being built (admin/linkpage/LinkPhone.tsx).
  useEffect(() => { if (preview) window.parent.postMessage({ type: "PREVIEW_READY" }, window.location.origin); }, [preview]);

  // Not marked as drawn while it loads, so the ready-drawn copy (scripts/prerender-storefront.mjs) waits for the cards.
  // A page switched on since this tab last read the shop is waited for too, rather than sending the visitor away from it.
  if (loading || (!on && !fresh && !loadError)) return <div className="fm-lp" aria-busy="true" style={{ background: settings?.design?.backgroundColor }} />;
  if (!page || !on) return <Navigate to="/" replace />;
  return <Drawn cards={cardsShownOn(page)} settings={settings} books={books || []} pages={pages || []} preview={preview} />;
}

function Drawn({ cards, settings, books, pages, preview }: { cards: LinkCard[]; settings: any; books: any[]; pages: any[]; preview: boolean }) {
  const design = settings?.design;
  const c = (key: string) => getCopy(design, key);
  const { formatBookPrice } = useCurrency();
  const name = c("siteName");
  // The owner's phone keeps a card that isn't finished yet, so it doesn't vanish while it is being filled in.
  const opens = (card: LinkCard) => (preview && !card.to) || (opensSomething(card.to, books, pages) && !isSoldOut(linkedBook(card.to, books)));
  const top = cards.find(card => card.kind === "top" && opens(card));
  const topBook = top ? linkedBook(top.to, books) : null;
  const shared = top?.photo || smallPhotoUrl(topBook?.photos?.[0], 960);
  useSEO({ title: name, exactTitle: true, description: c("linkPageDescription"), noindex: true, ...(shared ? { image: shared } : {}) });

  const draw = (card: LinkCard): ReactNode => {
    if (card.kind === "signup") return <LinkSignup design={design} title={card.title} note={card.note} onJoin={() => countLinkTap(card.id)} />;
    if (card.kind === "products") {
      const list = cardBooks(card, books, topBook?.id);
      return !!list.length && (
        <section>
          <h2 className="fm-lp-head">{card.title || c("linkPageBooks")}</h2>
          <ul>{list.map(book => {
            const cover = smallPhotoUrl(book.photos?.[0], 186), artist = cardCreator(book);
            return <li key={book.id} data-book={book.id}><Link to={bookLink(book)} className="fm-lp-book">
              {cover ? <img src={cover} alt="" width={62} height={62} loading="lazy" /> : <span aria-hidden="true" />}
              <span className="fm-lp-words"><b>{breakableTitle(book.title)}</b>{artist && <small>{artist}</small>}</span>
              <span className="fm-lp-price">{formatBookPrice(book)}</span>
            </Link></li>;
          })}</ul>
        </section>
      );
    }
    if (!opens(card)) return null;
    const book = linkedBook(card.to, books), title = card.title || book?.title || plainAddress(card.to) || c("linkPageOpen");
    if (card.kind === "top") {
      const own = responsiveSource(card.photo, card.photoMedia), cover = book?.photos?.[0];
      const src = card.photo || smallPhotoUrl(cover, 960), note = card.note || (book ? cardCreator(book) : "");
      return (
        <To to={card.to || "/"} className="fm-lp-top">
          {src && <img src={src} alt="" fetchPriority="high" {...(card.photo ? own && { srcSet: own.srcSet, sizes: TOP_SIZES, width: own.width, height: own.height } : photoSrcSet(cover, TOP_SIZES))} />}
          <h2>{breakableTitle(title)}</h2>
          {note && <p>{note}</p>}
          <span className="fm-lp-go">{card.button || c("linkPageOpen")}</span>
        </To>
      );
    }
    return <To to={card.to || "/"}><span>{breakableTitle(title)}{card.note && <small>{card.note}</small>}</span><i aria-hidden="true">→</i></To>;
  };

  // Links that follow each other are one list. Each card carries its id, for counting taps and for the admin's phone.
  const drawn = cards.map(card => ({ card, node: draw(card) })).filter(({ node }) => !!node);
  const blocks: ReactNode[] = [];
  for (let i = 0; i < drawn.length; i++) {
    const { card, node } = drawn[i];
    if (card.kind !== "link") { blocks.push(<div key={card.id} data-cards={card.id}>{node}</div>); continue; }
    const run: ReactNode[] = [];
    for (; i < drawn.length && drawn[i].card.kind === "link"; i++) run.push(<li key={drawn[i].card.id} data-cards={drawn[i].card.id}>{drawn[i].node}</li>);
    i -= 1;
    blocks.push(<ul key={card.id} className="fm-lp-links">{run}</ul>);
  }
  // Nothing in the preview leads anywhere: it is a picture of the page.
  const stay = preview ? (e: MouseEvent) => { if ((e.target as Element).closest?.("a")) { e.preventDefault(); e.stopPropagation(); } } : undefined;
  const style = { "--lp-line": accessibleText(design?.buttonColor || design?.primaryColor || "#e8402a", design?.backgroundColor || "#000000") } as CSSProperties;
  return (
    <div data-fm-store data-studio-target="copy:Link page|style:colors" data-studio-label="Link page" className="fm-lp fm-page" style={style} onClickCapture={stay}>
      <StorefrontThemeStyle design={design} />
      <style>{LINK_CSS}</style>
      <main className="fm-lp-page">
        <PartPage design={design} surface="linkPage" part="links" books={books}>
          <h1 className="fm-lp-name"><Link to="/">{name}</Link></h1>
          {blocks}
          {/* Everything on it is over or sold out: the shop itself is still one tap away. */}
          {!blocks.length && <ul className="fm-lp-links"><li><To to="/"><span>{c("linkPageShop")}</span><i aria-hidden="true">→</i></To></li></ul>}
        </PartPage>
      </main>
    </div>
  );
}
