// Parts added on 31 December 2026: a photo opening, a big introduction, a band of colour, a lookbook, the team, stockists, a table and
// a question form. Each wears the shop's own fonts, colours, corners and buttons (styles/more-parts.css) and holds the same words and
// photos whichever layout is picked. SectionComponents.tsx passes them on, so a design finds them by name like every other section.
import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { useCart } from "../CartContext";
import { useCurrency } from "../CurrencyContext";
import { quickAddChoice } from "../features/site/buyable";
import { comingSoonActive } from "../features/site/comingSoon";
import { submitContactMessage } from "../features/site/contactMessages";
import { OTHER, formMessage, missingAnswers, questionsOf, tooLong, type Question, type Reply } from "../features/site/formBuilder";
import { mediaKey, phonePhoto } from "../features/site/mediaRef";
import { pickBook, selectBooks } from "../features/site/merchandising";
import { smallPhotoUrl } from "../features/site/photoSources";
import { ResponsiveImage } from "./ResponsiveImage";
import { useSectionCopy } from "./sectionCopy";
import { fb } from "./sectionFallbacks";
import { AnimationContainer, StyledImage, aClass, bStyle, bgStyle, blockEditAttrs, bookHref, btnS, hStyle, inStudioPreview, mw, newTabAttrs, openInApp, sampleInPreview, siteHref, spacingStyle, visibleBlocks } from "./sectionKit";

const vars = (v: Record<string, string | undefined>) => v as CSSProperties;

/** How wide a heading's longest word is, in its own letters: capitals of a wide font are about .72 of the letter size. */
const wordStyle = (title: unknown) => vars({ "--word": String(Math.max(1, ...String(title).split(/[\s-]+/).map(w => w.length)) * 0.72) });

/** The small line, heading and words at the top of a part. Nothing typed: nothing drawn. */
function PartHead({ settings, title, words = "subtitle" }: { settings: any; title: string; words?: string }) {
  if (!settings.eyebrow && !title && !settings[words]) return null;
  return (
    <div className={`fm-part-head ${aClass(settings)}`}>
      {settings.eyebrow && <p className="fm-part-kicker" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
      {title && <h2 className="fm-part-title" style={hStyle(settings)} data-theme-field="title">{title}</h2>}
      {settings[words] && <p className="fm-part-words fm-muted" style={bStyle(settings)} data-theme-field={words}>{settings[words]}</p>}
    </div>
  );
}

/** Up to two buttons. A button with nowhere to go shows only in Studio, where its link can be added. */
function PartButtons({ settings }: { settings: any }) {
  const shown = ([["ctaText", "ctaUrl"], ["secondText", "secondUrl"]] as const).filter(([text, url]) => settings[text] && (settings[url] || inStudioPreview()));
  if (!shown.length) return null;
  return (
    <div className="fm-part-btns">
      {shown.map(([text, url], i) => (
        <a key={text} href={siteHref(settings[url])} {...newTabAttrs(settings[url])} className={`fm-part-btn rounded-full${i ? " is-second" : ""}`} style={i ? undefined : btnS(settings)}>
          <span data-theme-field={text}>{settings[text]}</span>
        </a>
      ))}
    </div>
  );
}

/** Where a photo goes before one is picked: a quiet box in Studio, nothing for shoppers. */
const EmptyPhoto = () => (inStudioPreview() ? <span className="fm-part-nophoto" aria-hidden="true" /> : null);

/** The words of a part, which may drift in as the shopper reaches them. One box around them either way, so the layout never depends on it. */
const Words = ({ moving, className, children }: { moving: any; className: string; children: ReactNode }) => (
  moving ? <AnimationContainer enabled className={className}>{children}</AnimationContainer> : <div className={className}>{children}</div>
);

const Part = ({ settings, width, children, ...rest }: { settings: any; width: string; children: ReactNode; [k: string]: unknown }) => (
  <section style={bgStyle(settings)} {...rest}>
    <div className={`fm-part mx-auto ${mw(settings, width)}`} data-studio-spacing="" style={spacingStyle(settings)}>{children}</div>
  </section>
);

// ── Photo opening ────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export const PHOTO_OPENING_LAYOUTS = ["over", "card", "right", "left", "top", "under", "pair"] as const;

/** A photo with the shop's words on it, beside it or under it. Every layout keeps the same words, photos and buttons. */
export function PhotoOpeningSection({ settings, enableAnimations }: any) {
  const layout = (PHOTO_OPENING_LAYOUTS as readonly string[]).includes(settings.layout) ? settings.layout : "over";
  const title = settings.title ?? fb("PhotoOpeningSection.title");
  const onPhoto = layout === "over" && Boolean(settings.imageUrl);
  const shade = Math.max(0, Math.min(80, Number(settings.shade ?? 45))) / 100;
  const photo = (key: "imageUrl" | "secondImageUrl", alt: string, sizes: string) => (
    <div className="fm-open-photo" data-photo-frame="">
      {settings[key] ? <StyledImage src={settings[key]} alt={settings[alt] || ""} settings={settings} fieldKey={key} sizes={sizes} loading="eager" decoding="async" fetchPriority="high" /> : <EmptyPhoto />}
    </div>
  );
  const half = layout === "right" || layout === "left" || layout === "pair";
  return (
    <section style={{ ...bgStyle(settings), ...vars({ "--open-shade": String(shade) }) }} className="fm-open" data-layout={layout} data-height={settings.height || "medium"}
      data-place={layout === "over" || layout === "card" ? settings.place || "bottom-left" : undefined} data-on-photo={onPhoto || undefined}>
      <div className="fm-open-photos">
        {photo("imageUrl", "imageAlt", half ? "(min-width: 768px) 50vw, 100vw" : "100vw")}
        {layout === "pair" && photo("secondImageUrl", "secondImageAlt", "(min-width: 768px) 50vw, 50vw")}
      </div>
      <div className="fm-open-copy" data-studio-spacing="" style={spacingStyle(settings)}>
        <Words moving={enableAnimations} className="fm-open-words">
          {settings.eyebrow && <p className="fm-part-kicker" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
          {title && <h2 className="fm-open-title" style={{ ...wordStyle(title), ...hStyle(settings) }} data-theme-field="title">{title}</h2>}
          {settings.body && <p className="fm-open-body" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
          <PartButtons settings={settings} />
        </Words>
      </div>
    </section>
  );
}

// ── Big introduction ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A few very large words with a paragraph: beside it, under it or centred. */
export function BigIntroSection({ settings, enableAnimations }: any) {
  const layout = ["beside", "under", "centre"].includes(settings.layout) ? settings.layout : "beside";
  const title = settings.title ?? fb("BigIntroSection.title");
  return (
    <Part settings={settings} width="max-w-7xl">
      <AnimationContainer enabled={enableAnimations}>
        <div className="fm-intro" data-layout={layout} data-size={settings.size || "large"}>
          <div className="fm-intro-lead">
            {settings.eyebrow && <p className="fm-part-kicker" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
            {title && <h2 className="fm-intro-title" style={{ ...wordStyle(title), ...hStyle(settings) }} data-theme-field="title">{title}</h2>}
          </div>
          <div className="fm-intro-side">
            {settings.body && <p className="fm-intro-body" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
            <PartButtons settings={settings} />
          </div>
        </div>
      </AnimationContainer>
    </Part>
  );
}

// ── Band of colour ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Words on the shop's own colour: one band, a band with a photo, or two colours side by side with a line someone said. */
export function ColourBandSection({ settings, enableAnimations }: any) {
  const layout = ["band", "photo", "two"].includes(settings.layout) ? settings.layout : "band";
  const title = settings.title ?? fb("ColourBandSection.title");
  const second = layout === "photo" || (layout === "two" && (settings.quote || settings.imageUrl || inStudioPreview()));
  return (
    <section className="fm-band" data-layout={second ? layout : "band"} style={{ ...bgStyle(settings), ...vars({ "--band-bg": settings.bandColor || undefined, "--band-ink": settings.bandTextColor || undefined, "--band2-bg": settings.secondColor || undefined, "--band2-ink": settings.secondTextColor || undefined }) }}>
      <div className="fm-band-main" data-studio-spacing="" style={spacingStyle(settings)}>
        <Words moving={enableAnimations} className="fm-band-words">
          {settings.eyebrow && <p className="fm-part-kicker" style={bStyle(settings)} data-theme-field="eyebrow">{settings.eyebrow}</p>}
          {title && <h2 className="fm-band-title" style={{ ...wordStyle(title), ...hStyle(settings) }} data-theme-field="title">{title}</h2>}
          {settings.body && <p className="fm-band-body" style={bStyle(settings)} data-theme-field="body">{settings.body}</p>}
          <PartButtons settings={settings} />
        </Words>
      </div>
      {second && (
        <div className="fm-band-second">
          {settings.imageUrl
            ? <div className="fm-band-photo" data-photo-frame=""><StyledImage src={settings.imageUrl} alt={settings.imageAlt || ""} settings={settings} fieldKey="imageUrl" sizes="(min-width: 768px) 50vw, 100vw" loading="lazy" decoding="async" /></div>
            : layout === "photo" && <EmptyPhoto />}
          {layout === "two" && settings.quote && (
            <figure className="fm-band-quote">
              <blockquote style={hStyle(settings)} data-theme-field="quote">{settings.quote}</blockquote>
              {settings.quoteBy && <figcaption style={bStyle(settings)} data-theme-field="quoteBy">{settings.quoteBy}</figcaption>}
            </figure>
          )}
        </div>
      )}
    </section>
  );
}

// ── Lookbook ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

type Dot = { book: any; x: number; y: number };
const pct = (v: unknown, fallback: number) => { const n = Number(v); return v == null || v === "" || !Number.isFinite(n) ? fallback : Math.max(5, Math.min(95, n)); };

// Runs once, when the element appears: a card that opened under the photo, or a thank-you that took the place of a long form, is brought
// into view.
const bringIntoView = (el: HTMLElement | null) => el?.scrollIntoView?.({ block: "nearest" });
const readOut = (el: HTMLElement | null) => { el?.scrollIntoView?.({ block: "center" }); el?.focus({ preventScroll: true }); };

/** The little card a dot opens: the book, its price, and one button (Add to bag, or the book's page when there is something to choose). */
function DotCard({ book, settings, onOpen, onClose, id }: { book: any; settings: any; onOpen?: (b: any) => void; onClose: () => void; id: string }) {
  const { addToCart } = useCart();
  const { formatBookPrice } = useCurrency();
  const [added, setAdded] = useState(false);
  const word = (key: string) => settings[key] ?? fb(`LookbookSection.${key}`);
  const quick = quickAddChoice(book);
  const choose = (Array.isArray(book.variants) && book.variants.length > 1) || (Array.isArray(book.addOns) && book.addOns.length > 0) || book.preorder === true || comingSoonActive(book) || book.productType === "giftCard";
  const soldOut = !choose && !quick.inStock;
  const photo = smallPhotoUrl(book.photos?.[0], 160);
  const open = openInApp(() => onOpen?.(book));
  return (
    <div id={id} ref={bringIntoView} role="group" aria-label={book.title} className="fm-look-card">
      {photo && <a href={bookHref(book)} onClick={open} tabIndex={-1} aria-hidden="true" className="fm-look-thumb"><img src={photo} alt="" loading="lazy" decoding="async" /></a>}
      <div className="min-w-0">
        <p className="fm-look-name"><a href={bookHref(book)} onClick={open}>{book.title}</a></p>
        {settings.showPrices !== false && <p className="fm-muted fm-look-price">{formatBookPrice(book)}</p>}
        <div className="fm-look-acts">
          {choose
            ? <a href={bookHref(book)} onClick={open} className="fm-part-btn is-small rounded-full" style={btnS(settings)}><span data-theme-field="viewText">{word("viewText")}</span></a>
            : <button type="button" disabled={soldOut} className="fm-part-btn is-small rounded-full" style={btnS(settings)} onClick={() => { if (addToCart(book, quick.variant)) { setAdded(true); window.setTimeout(() => setAdded(false), 2500); } }}>
                <span data-theme-field={soldOut ? "soldOutText" : added ? "addedText" : "addText"}>{word(soldOut ? "soldOutText" : added ? "addedText" : "addText")}</span>
              </button>}
          <button type="button" className="fm-look-close" onClick={onClose}><span data-theme-field="closeText">{word("closeText")}</span></button>
        </div>
        <span role="status" className="sr-only">{added ? word("addedText") : ""}</span>
      </div>
    </div>
  );
}

function Look({ block, index, dots, image, alt, settings, onOpen, sizes }: { block: any; index: number; dots: Dot[]; image: string; alt: string; settings: any; onOpen?: (b: any) => void; sizes: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const sc = useSectionCopy();
  const id = useId();
  const shown = open === null ? null : dots[open];
  return (
    <figure className="fm-look" {...blockEditAttrs(block, index)} onKeyDown={e => { if (e.key === "Escape" && open !== null) { e.stopPropagation(); setOpen(null); } }}>
      <div className="fm-look-photo" data-photo-frame="">
        {image ? <ResponsiveImage src={image} media={block.imageUrl ? block[mediaKey("imageUrl")] : undefined} phone={block.imageUrl ? phonePhoto(block, "imageUrl") : undefined} sizes={sizes} alt={alt} loading="lazy" decoding="async" /> : <EmptyPhoto />}
        {dots.map((d, i) => (
          <button key={i} type="button" className="fm-look-dot" style={{ left: `${d.x}%`, top: `${d.y}%` }} aria-expanded={open === i} aria-controls={open === i ? id : undefined}
            aria-label={sc("sectionViewBook", { title: d.book.title })} onClick={() => setOpen(open === i ? null : i)}><span aria-hidden="true" /></button>
        ))}
      </div>
      {shown && <DotCard key={open} id={id} book={shown.book} settings={settings} onOpen={onOpen} onClose={() => setOpen(null)} />}
      {block.caption && <figcaption className="fm-look-caption fm-muted" style={bStyle(settings)} data-theme-field="caption">{block.caption}</figcaption>}
    </figure>
  );
}

/** Photos with dots on the books in them. A dot opens the book's own little card. */
export function LookbookSection({ settings, books, onProductClick, enableAnimations }: any) {
  const list = selectBooks(books || [], {});
  const looks = sampleInPreview(visibleBlocks(settings.items || []), [{}, {}, {}]);
  if (!looks.length) return null;
  // A dot with no book picked shows one of the shop's books, in Studio only, so a new lookbook has something to look at.
  const bookFor = (slug: unknown, n: number) => slug ? pickBook((books || []).filter((b: any) => b.slug === slug || b.id === slug), { productSlug: String(slug) }) : inStudioPreview() && list.length ? list[n % list.length] : undefined;
  const cols = Math.max(2, Math.min(4, Number(settings.columns) || 3));
  const slider = settings.layout === "slider";
  return (
    <Part settings={settings} width="max-w-7xl">
      <AnimationContainer enabled={enableAnimations}>
        <PartHead settings={settings} title={settings.title ?? fb("LookbookSection.title")} />
        <div className={slider ? "fm-look-slider" : "fm-look-grid"} data-cols={cols} data-shape={settings.shape || "tall"} tabIndex={slider ? 0 : undefined} role={slider ? "group" : undefined} aria-label={slider ? settings.title ?? fb("LookbookSection.title") : undefined}>
          {looks.map((b: any, i: number) => {
            const dots = [{ book: bookFor(b.productSlug, i * 2), x: pct(b.x, 40), y: pct(b.y, 45) }, ...(b.secondProductSlug ? [{ book: bookFor(b.secondProductSlug, i * 2 + 1), x: pct(b.secondX, 68), y: pct(b.secondY, 70) }] : [])].filter(d => d.book);
            return <Look key={b.id || i} block={b} index={i} dots={dots} image={b.imageUrl || dots[0]?.book?.photos?.[0]?.url || ""} alt={b.imageAlt || (b.imageUrl ? "" : dots[0]?.book?.title || "")} settings={settings} onOpen={onProductClick} sizes={`(min-width: 1024px) ${Math.round(100 / cols)}vw, 80vw`} />;
          })}
        </div>
      </AnimationContainer>
    </Part>
  );
}

// ── Team, stockists, table ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The people behind the press. */
export function TeamSection({ settings, enableAnimations }: any) {
  const people = sampleInPreview(visibleBlocks(settings.items || []), [{ name: "Add people as blocks", role: "What they do" }]);
  if (!people.length) return null;
  return (
    <Part settings={settings} width="max-w-6xl">
      <AnimationContainer enabled={enableAnimations}>
        <PartHead settings={settings} title={settings.title ?? fb("TeamSection.title")} />
        <ul className={`fm-team ${aClass(settings)}`} data-layout={settings.layout === "rows" ? "rows" : "grid"} data-cols={Math.max(2, Math.min(4, Number(settings.columns) || 3))}>
          {people.map((p: any, i: number) => (
            <li key={p.id || i} {...blockEditAttrs(p, i)}>
              {settings.showPhotos !== false && (p.imageUrl || inStudioPreview()) && (
                <div className="fm-team-photo" data-round={settings.photoShape === "round" || undefined} data-photo-frame="">
                  {p.imageUrl ? <ResponsiveImage src={p.imageUrl} media={p[mediaKey("imageUrl")]} phone={phonePhoto(p, "imageUrl")} sizes="(min-width: 768px) 33vw, 50vw" alt={p.imageAlt || p.name || ""} loading="lazy" decoding="async" /> : <EmptyPhoto />}
                </div>
              )}
              <div>
                <h3 className="fm-part-name" style={hStyle({ ...settings, headingSize: undefined })} data-theme-field="name">{p.name}</h3>
                {p.role && <p className="fm-part-small fm-muted" style={bStyle(settings)} data-theme-field="role">{p.role}</p>}
                {p.bio && <p className="fm-team-bio" style={bStyle(settings)} data-theme-field="bio">{p.bio}</p>}
                {p.linkUrl && p.linkText && <a href={siteHref(p.linkUrl)} {...newTabAttrs(p.linkUrl)} className="fm-part-link" data-theme-field="linkText">{p.linkText}</a>}
              </div>
            </li>
          ))}
        </ul>
      </AnimationContainer>
    </Part>
  );
}

/** Shops that carry the books, grouped by region when they have one. */
export function StockistsSection({ settings, enableAnimations }: any) {
  const places = sampleInPreview(visibleBlocks(settings.items || []), [{ name: "Add shops as blocks", town: "Town", address: "Street address" }]);
  if (!places.length) return null;
  const regions = [...new Set(places.map((p: any) => String(p.region || "").trim()))].sort((a, b) => Number(Boolean(a)) - Number(Boolean(b)));
  return (
    <Part settings={settings} width="max-w-6xl">
      <AnimationContainer enabled={enableAnimations}>
        <PartHead settings={settings} title={settings.title ?? fb("StockistsSection.title")} />
        {regions.map(region => (
          <div key={region || "-"} className="fm-stock-group">
            {region && <h3 className={`fm-stock-region ${aClass(settings)}`} style={bStyle(settings)}>{region}</h3>}
            <ul className={`fm-stock ${aClass(settings)}`} data-layout={settings.layout === "list" ? "list" : "grid"}>
              {places.map((p: any, i: number) => String(p.region || "").trim() === region && (
                <li key={p.id || i} {...blockEditAttrs(p, i)}>
                  <p className="fm-part-name" style={hStyle({ ...settings, headingSize: undefined })}>{p.linkUrl ? <a href={siteHref(p.linkUrl)} {...newTabAttrs(p.linkUrl)} data-theme-field="name">{p.name}</a> : <span data-theme-field="name">{p.name}</span>}</p>
                  {(p.address || p.town) && <p className="fm-stock-where" style={bStyle(settings)}>
                    {p.address && <span data-theme-field="address">{p.address}</span>}{p.address && p.town && <br />}{p.town && <span className="fm-muted" data-theme-field="town">{p.town}</span>}
                  </p>}
                  {p.note && <p className="fm-part-small fm-muted" style={bStyle(settings)} data-theme-field="note">{p.note}</p>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </AnimationContainer>
    </Part>
  );
}

/** A few columns of facts: sizes, prices, opening times. On a phone it scrolls sideways inside itself. */
export function TableSection({ settings, enableAnimations }: any) {
  const rows = sampleInPreview(visibleBlocks(settings.items || []), [{ c1: "Add rows as blocks" }]);
  const headId = useId();
  if (!rows.length) return null;
  const cols = Array.from({ length: Math.max(2, Math.min(5, Number(settings.columns) || 3)) }, (_, i) => i + 1);
  const title = settings.title ?? fb("TableSection.title");
  return (
    <Part settings={settings} width="max-w-4xl">
      <AnimationContainer enabled={enableAnimations}>
        <div id={headId}><PartHead settings={settings} title={title} /></div>
        <div className="fm-table-wrap" data-look={settings.look || "lines"} tabIndex={0} role="group" aria-labelledby={headId}>
          <table className="fm-table" style={bStyle(settings)}>
            {cols.some(n => settings[`h${n}`]) && <thead><tr>{cols.map(n => <th key={n} scope="col" data-theme-field={`h${n}`}>{settings[`h${n}`]}</th>)}</tr></thead>}
            <tbody>{rows.map((r: any, i: number) => (
              <tr key={r.id || i} {...blockEditAttrs(r, i)}>
                {cols.map(n => n === 1 ? <th key={n} scope="row" data-theme-field="c1">{r.c1}</th> : <td key={n} data-theme-field={`c${n}`}>{r[`c${n}`]}</td>)}
              </tr>
            ))}</tbody>
          </table>
        </div>
        {settings.note && <p className="fm-table-note fm-muted" style={bStyle(settings)} data-theme-field="note">{settings.note}</p>}
      </AnimationContainer>
    </Part>
  );
}

// ── Question form ────────────────────────────────────────────────────────────────────────────────────────────────────────────────

type AskProps = { q: Question; index: number; reply: Reply; patch: (r: Reply) => void; missing: boolean; word: (k: string) => string; id: string };

function Ask({ q, index, reply, patch, missing, word, id }: AskProps) {
  const other = word("otherChoice");
  const described = [q.hint && `${id}-hint`, missing && `${id}-err`].filter(Boolean).join(" ") || undefined;
  const label = <>{q.label}{q.required && <span className="fm-form-req" aria-hidden="true">*</span>}</>;
  const hint = q.hint && <span id={`${id}-hint`} className="fm-form-hint fm-muted">{q.hint}</span>;
  const error = missing && <span id={`${id}-err`} className="fm-form-error" role="alert" data-theme-field="missingMessage">{word("missingMessage")}</span>;
  const attrs = blockEditAttrs({ id: q.id }, index);
  if (q.kind === "choice" || q.kind === "choices") {
    const many = q.kind === "choices", picked = many ? reply.picked || [] : [reply.value || ""];
    const toggle = (v: string) => patch(many ? { picked: picked.includes(v) ? picked.filter(p => p !== v) : [...picked, v] } : { value: v });
    return (
      <fieldset className="fm-form-field" aria-describedby={described} {...attrs}>
        <legend>{label}</legend>
        {hint}
        <div className="fm-form-options" id={id} tabIndex={-1}>
          {[...q.options, OTHER].map(v => (
            <label key={v} className="fm-form-option">
              <input type={many ? "checkbox" : "radio"} name={id} value={v} checked={picked.includes(v)} onChange={() => toggle(v)} />
              <span data-theme-field={v === OTHER ? "otherChoice" : undefined}>{v === OTHER ? other : v}</span>
            </label>
          ))}
        </div>
        {picked.includes(OTHER) && <input type="text" maxLength={200} className="fm-form-input" aria-label={`${q.label}: ${other}`} placeholder={word("otherPlaceholder")} value={reply.other || ""} onChange={e => patch({ other: e.target.value })} />}
        {error}
      </fieldset>
    );
  }
  if (q.kind === "tick") return (
    <div className="fm-form-field" {...attrs}>
      <label className="fm-form-option"><input id={id} type="checkbox" checked={reply.value === "yes"} onChange={e => patch({ value: e.target.checked ? "yes" : "" })} aria-describedby={described} aria-required={q.required || undefined} /><span>{label}</span></label>
      {hint}{error}
    </div>
  );
  const box = { id, value: reply.value || "", onChange: (e: any) => patch({ value: e.target.value }), className: "fm-form-input", "aria-describedby": described, "aria-invalid": missing || undefined, "aria-required": q.required || undefined };
  return (
    <div className="fm-form-field" {...attrs}>
      <label htmlFor={id}>{label}</label>
      {hint}
      {q.kind === "long" ? <textarea rows={4} maxLength={2000} {...box} /> : <input type={q.kind === "short" ? "text" : q.kind} maxLength={q.kind === "short" ? 500 : undefined} step={q.kind === "number" ? "any" : undefined} {...box} />}
      {error}
    </div>
  );
}

/** The shop's own questions. The answers arrive in Messages and by email like any other message; nothing is sent from Studio. */
export function QuestionFormSection({ settings, enableAnimations }: any) {
  const word = (k: string): string => settings[k] ?? fb(`QuestionFormSection.${k}`);
  const questions = questionsOf(sampleInPreview(visibleBlocks(settings.items || []), [{ id: "sample", label: "Add your questions as blocks", kind: "long" }]));
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error" | "long">("idle");
  const [who, setWho] = useState({ name: "", email: "", message: "", website: "" });
  const [replies, setReplies] = useState<Record<string, Reply>>({});
  const [missing, setMissing] = useState<string[]>([]);
  const uid = useId();
  const set = (k: keyof typeof who) => (e: any) => setWho(w => ({ ...w, [k]: e.target.value }));
  const showMessage = settings.showMessage === true || !questions.length;
  const submit = async (e: any) => {
    e.preventDefault();
    if (status === "sending") return;
    const blank = missingAnswers(questions, replies, word("otherChoice"));
    setMissing(blank);
    if (blank.length) {
      const first = document.getElementById(`${uid}-${blank[0]}`);
      first?.focus({ preventScroll: true });
      first?.closest(".fm-form-field")?.scrollIntoView?.({ block: "center" });
      return;
    }
    // Bots fill the hidden field; they see the thank-you and move on. The Studio preview shows it too and sends nothing.
    if (who.website || inStudioPreview()) { setStatus("sent"); return; }
    const name = String(settings.formName || settings.title || fb("QuestionFormSection.title")).trim();
    const message = formMessage(questions, replies, word("otherChoice"), showMessage ? who.message : "") || name;
    if (tooLong(message)) { setStatus("long"); return; }
    setStatus("sending");
    try {
      await submitContactMessage({ name: who.name.trim(), email: who.email.trim(), subject: name, message, page: window.location.pathname });
      setStatus("sent");
    } catch (err) {
      console.error("Question form failed", err);
      setStatus("error");
    }
  };
  // A question stops asking as soon as it has an answer.
  const stillBlank = missing.length ? missingAnswers(questions, replies, word("otherChoice")) : [];
  const req = <span className="fm-form-req" aria-hidden="true">*</span>;
  return (
    <Part settings={settings} width={settings.layout === "beside" ? "max-w-6xl" : "max-w-2xl"}>
      <AnimationContainer enabled={enableAnimations}>
        <div className="fm-form" data-layout={settings.layout === "beside" ? "beside" : "plain"}>
          <PartHead settings={settings} title={settings.title ?? fb("QuestionFormSection.title")} />
          {status === "sent" ? <p ref={readOut} tabIndex={-1} className="fm-form-done" role="status" data-theme-field="successMessage">{word("successMessage")}</p> : (
            <form className="fm-form-fields" onSubmit={submit}>
              <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={who.website} onChange={set("website")} />
              <div className="fm-form-who">
                <label className="fm-form-field"><span><span data-theme-field="nameLabel">{word("nameLabel")}</span>{req}</span>
                  <input type="text" required maxLength={120} autoComplete="name" className="fm-form-input" value={who.name} onChange={set("name")} /></label>
                <label className="fm-form-field"><span><span data-theme-field="emailLabel">{word("emailLabel")}</span>{req}</span>
                  <input type="email" required maxLength={254} autoComplete="email" className="fm-form-input" value={who.email} onChange={set("email")} /></label>
              </div>
              {questions.map((q, i) => <Ask key={q.id} q={q} index={i} id={`${uid}-${q.id}`} word={word} missing={missing.includes(q.id) && stillBlank.includes(q.id)} reply={replies[q.id] || {}} patch={r => setReplies(was => ({ ...was, [q.id]: { ...was[q.id], ...r } }))} />)}
              {showMessage && <label className="fm-form-field"><span data-theme-field="messageLabel">{word("messageLabel")}</span>
                <textarea rows={4} maxLength={3000} required={!questions.length} className="fm-form-input" value={who.message} onChange={set("message")} /></label>}
              {(status === "error" || status === "long") && <p className="fm-form-error" role="alert" data-theme-field={status === "long" ? "longMessage" : "errorMessage"}>{word(status === "long" ? "longMessage" : "errorMessage")}</p>}
              <div className="fm-part-btns">
                <button type="submit" disabled={status === "sending"} className="fm-part-btn rounded-full" style={btnS(settings)}><span data-theme-field={status === "sending" ? "sendingLabel" : "buttonLabel"}>{word(status === "sending" ? "sendingLabel" : "buttonLabel")}</span></button>
              </div>
            </form>
          )}
        </div>
      </AnimationContainer>
    </Part>
  );
}
