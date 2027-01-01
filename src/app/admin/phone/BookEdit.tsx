// Everything about one book, a part at a time: what it says, its photos, price, copies, editions, extras, where it is filed, how
// Google shows it, and when it shows. Each part saves only what you changed in it, through the book editor's own rules
// (bookEditorState.ts, bookSave.ts). "The whole editor" opens the page a computer has.
import { useEffect, useMemo, useState, type ComponentType } from "react";
import { flushSync } from "react-dom";
import { adminApi } from "../api";
import { bookReferences, bookAuthor } from "../catalogList";
import { catalogPublishIssues } from "../catalogPublishReview";
import { blankBook, bookChecklist, bookForm, bookProblems, bookToSave, BOOK_FORMATS, editionReferencePrices, editorDirty, fillEmpty, isbnWarning, isDigitalFormat, lookupIsbn, needsPublishReview, publishDateInput, referencePrices, slugClash, slugFollowsTitle, slugLocked, slugifyTitle, type BookProblem, type BookTab } from "../bookEditorState";
import { savePart, storeDownload } from "../bookSave";
import { sameValue } from "../bookStockMerge";
import { inventoryLinkApi } from "../inventoryLinkApi";
import { isStockLinked, type InventoryLinks } from "../inventoryLink";
import { isBoxSet, isGiftCardProduct, saleStatus, saleWindowProblem } from "../productExtras";
import { askAi, bookAiInput } from "../aiWriter";
import { validHsCode, DEFAULT_CUSTOMS_DESCRIPTION, DEFAULT_HS_CODE } from "../customsFields";
import { plainError } from "../plainError";
import { useSettingsDirty } from "../settingsDirty";
import { shownPhotos } from "../../features/site/shownPhotos.mjs";
import { BUILTIN_DETAILS, builtinDetailValue, editorDetailRows, type DetailRow } from "../../features/site/detailRows";
import { useCurrency } from "../../CurrencyContext";
import { Big, Btn, Chips, Failed, Fields, InSheet, List, Nums, PageTop, Row, Say, Screen, Sec, Sure, Toggle, Waiting, Form, usePh, type PhoneApp } from "./kit";
import { FileRow, PartFields, WeightRow, WordsBox, type PartProps, type Put } from "./bookPart";
import { loadBooks, useAuthors, useBooks } from "./phoneData";
import { many } from "./orderWork";
import { useLoad } from "./useLoad";
import { bookAt, bookPartAt } from "./phoneRoute";
import { Asks, Categories, Editions, Extras, Google, Photos } from "./BookParts";

const money = (n: number) => `CA$${n.toFixed(2).replace(/\.00$/, "")}`;
const GROUP = "formtop";

/* ── What readers read ─────────────────────────────────────────────── */

function Words({ f, was, id, put, books }: PartProps) {
  const ph = usePh(), authors = useAuthors();
  const [open, setOpen] = useState(false), [before, setBefore] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const locked = slugLocked(was, open), clash = slugClash(f.slug, id, books);
  const title = (v: string) => put((b: any) => ({ ...b, title: v, ...(slugFollowsTitle(b, slugLocked(was, open)) ? { slug: slugifyTitle(v) } : {}) }));
  const write = async () => {
    setBusy(true);
    try { const { description } = await askAi("bookDescription", bookAiInput(f)); setBefore(String(f.description || "")); put({ description }); ph.toast("Written. Check every fact before you save"); }
    catch (e: any) { ph.toast(e?.message || "The assistant couldn't answer", { bad: true }); } finally { setBusy(false); }
  };
  const ask = () => {
    if (!String(f.title || "").trim()) { ph.toast("Give it a name first", { bad: true }); return; }
    if (!String(f.description || "").trim()) { void write(); return; }
    ph.openSheet({ title: "Write these again?", node: <Sure yes="Write it" no="Keep mine" text="The assistant writes it from what is here now and the book's details. You can put yours back, and nothing is saved until you press Save." run={() => ph.closeSheet(() => { void write(); })} /> });
  };
  return <>
    <div className={GROUP}>
      <PartFields f={f} put={(p) => (typeof p === "object" && "title" in p ? title(p.title) : put(p))} fields={[
        { id: "title", label: "Name of the book", max: 300 },
        { id: "subtitle", label: "Who made it", placeholder: "Zoe Moss, Lucia Bellemare", hint: "As it reads under the name." },
        { id: "authorId", label: "Their page on your site", kind: "pick", options: [["", "None"], ...Object.entries(authors).map(([k, n]) => [k, n] as [string, string])] },
      ]} />
      <WordsBox label="About the book" rows={9} value={String(f.description || "")} onChange={(description) => put({ description })} hint={many(String(f.description || "").trim().split(/\s+/).filter(Boolean).length, "word")} />
    </div>
    <div className="two1"><Btn w s icon="spark" busy={busy} onClick={ask}>{busy ? "Writing" : f.description ? "Make it better" : "Write it for me"}</Btn>{before !== null && <Btn w s onClick={() => { put({ description: before }); setBefore(null); }}>Put mine back</Btn>}</div>
    <div className={GROUP}><WordsBox label="About the artist" rows={5} value={String(f.artistBio || "")} onChange={(artistBio) => put({ artistBio })} hint="Empty leaves its tab off the page." /></div>
    <Sec title="Its address" />
    {locked ? <List><Row wrap lo t={`/books/${f.slug}`} d="Kept as it is while the book is on the site" end="Change" next={false} onClick={() => ph.openSheet({ title: "Change its address?", node: <Sure yes="Change it" text="People who have the old one are sent to the new one once you save. Google takes a few weeks to show it." run={() => ph.closeSheet(() => setOpen(true))} /> })} /></List>
      : <div className={GROUP}><PartFields f={f} put={put} fields={[{ id: "slug", label: "After /books/", hint: f.slug ? undefined : "Made from the name when it's empty." }]} wrong={{ slug: clash }} /></div>}
  </>;
}

/* ── The book itself ───────────────────────────────────────────────── */

const ISBN_NONE = "Nobody has this one on record yet. Fill it in yourself.";
/** Fills only what is still empty from public records. */
async function isbnFill(ph: PhoneApp, f: any, put: Put) {
  const facts = await lookupIsbn(f.isbn);
  if (!facts) { ph.toast(ISBN_NONE); return; }
  const { filled } = fillEmpty(f, facts);
  if (filled.length) put((b: any) => ({ ...b, ...fillEmpty(b, facts).patch }));
  ph.toast(filled.length ? `Filled in the ${filled.join(", ")}. Check them` : "Everything it knows is filled in already");
}
function Facts({ f, put }: PartProps) {
  const ph = usePh(), [busy, setBusy] = useState(false), gift = isGiftCardProduct(f), file = isDigitalFormat(f.format);
  const rows = editorDetailRows(f), putRows = (detailRows: DetailRow[]) => put({ detailRows, extraDetails: [] });
  const row = (r: DetailRow, i: number) => {
    const known = BUILTIN_DETAILS.find((b) => b.key === r.key), name = known?.name || r.label || "New line";
    const move = (by: number) => { const n = [...rows]; [n[i + by], n[i]] = [n[i], n[i + by]]; ph.closeSheet(() => putRows(n)); };
    ph.openSheet({ title: name, node: <RowSheet r={r} known={known?.name} own={known ? builtinDetailValue(f, r.key) : ""} first={i === 0} last={i === rows.length - 1} move={move} done={(x) => ph.closeSheet(() => putRows(rows.map((y, j) => (j === i ? { ...y, ...x } : y))))} remove={() => ph.closeSheet(() => putRows(rows.filter((_, j) => j !== i)))} /> });
  };
  const date = publishDateInput(f.publishDate);
  return <>
    <div className={GROUP}>
      <PartFields f={f} put={put} fields={[{ id: "isbn", label: "ISBN", placeholder: "978…" }]} wrong={{ isbn: isbnWarning(f.isbn) }} />
      <Btn full s icon="spark" busy={busy} disabled={!String(f.isbn || "").trim()} onClick={() => { setBusy(true); void isbnFill(ph, f, put).catch(() => ph.toast("Couldn't look it up", { bad: true })).finally(() => setBusy(false)); }}>Fill the rest in from it</Btn>
      <div className="gap" />
      <PartFields f={f} put={put} wrong={{ publishDate: date.ok ? "" : "Use a year, or a full date like 2026-05-14." }} fields={[
        { id: "format", label: "What it is", kind: "pick", options: [...new Set([...BOOK_FORMATS, f.format].filter(Boolean))].map((x) => [x, x] as [string, string]) },
        { id: "publisher", label: "Publisher" }, { id: "edition", label: "Edition", placeholder: "First edition" },
        { id: "publishDate", label: "Came out", placeholder: "2026 or 2026-05-14", hint: "A year, or the full day." },
        { id: "pageCount", label: "Pages", kind: "number" }, { id: "language", label: "Language" },
        !gift && { id: "dimensions", label: "Size", placeholder: "16 x 22 cm" },
      ]} />
      {!gift && <WeightRow value={f.weight || ""} onChange={(weight) => put({ weight })} />}
      <PartFields f={f} put={put} fields={[{ id: "sku", label: "Your own code (SKU)" }, { id: "barcode", label: "Barcode" }]} />
    </div>
    <Sec title="Lines on its page" action={rows.length < 40 ? "Add one" : undefined} onAction={() => ph.openSheet({ title: "A new line", node: <Form button="Add it" fields={[{ id: "label", label: "Called", required: true, max: 60, placeholder: "Paper" }, { id: "value", label: "What it says", required: true, max: 500 }]} save={(v) => ph.closeSheet(() => putRows([...rows, { key: `custom:${Date.now().toString(36)}`, label: v.label.trim(), value: v.value.trim(), hidden: false }]))} /> })} />
    <List>{rows.map((r, i) => { const known = BUILTIN_DETAILS.find((b) => b.key === r.key), says = r.value || (known ? builtinDetailValue(f, r.key) : ""); return <Row key={r.key} lo wrap t={r.label || known?.name || "No name"} d={says || "Empty, so it doesn't show"} end={r.hidden ? "Hidden" : ""} onClick={() => row(r, i)} />; })}</List>
    {!gift && !file && <><Sec title="For parcels abroad" /><div className={GROUP}><PartFields f={f} put={put} wrong={{ hsTariffNumber: f.hsTariffNumber && !validHsCode(f.hsTariffNumber) ? "4 to 10 digits, like 4901.99." : "" }} fields={[
      { id: "customsDescription", label: "What it is, for customs", placeholder: DEFAULT_CUSTOMS_DESCRIPTION }, { id: "hsTariffNumber", label: "Customs code", placeholder: DEFAULT_HS_CODE, hint: "Empty uses the one for printed books." }, { id: "customsOriginCountry", label: "Printed in", placeholder: "CA", max: 2, hint: "Two letters. Empty uses the country you send from." }]} /></div></>}
  </>;
}
function RowSheet({ r, known, own, first, last, move, done, remove }: { r: DetailRow; known?: string; own: string; first: boolean; last: boolean; move: (by: number) => void; done: (x: Partial<DetailRow>) => void; remove: () => void }) {
  const [v, setV] = useState({ label: r.label || "", value: r.value || "", on: r.hidden ? "" : "1" });
  return <InSheet foot={<Btn k full onClick={() => done({ label: v.label, value: v.value, hidden: v.on !== "1" })}>Done</Btn>}>
    <Fields v={v} set={(k, x) => setV((s) => ({ ...s, [k]: x }))} fields={[{ id: "label", label: "Called", placeholder: known || "Paper", max: 60 }, { id: "value", label: "What it says", placeholder: own || undefined, hint: known ? "Empty uses the book's own detail." : undefined, max: 500 }, { id: "on", label: "Show it on the page", kind: "switch" }]} />
    <List>{!first && <Row lo icon="up" t="Move it up" next={false} onClick={() => move(-1)} />}{!last && <Row lo icon="down" t="Move it down" next={false} onClick={() => move(1)} />}{!known && <Row lo bad icon="bin" t="Remove it" onClick={remove} />}</List>
  </InSheet>;
}

/* ── Price ─────────────────────────────────────────────────────────── */

function Price({ f, put }: PartProps) {
  const n = (k: string) => Number(f[k]) || 0, own = !!f.manualCurrencyOverrides, sale = saleStatus(f), pays = sale === "on" ? n("salePrice") : n("retailPrice"), left = pays - n("costPrice");
  const off = (p: number) => Number((n("retailPrice") * (1 - p / 100)).toFixed(2));
  return <>
    <Nums items={[[money(left), "left over from each"], [pays > 0 ? `${Math.round((left / pays) * 100)}%` : "0%", "of the price"]]} />
    {left < 0 && pays > 0 && <Say tone="hot" icon="alert">It costs you more than people pay for it.</Say>}
    <div className={GROUP}><PartFields f={f} put={put} fields={[
      { id: "retailPrice", label: "Price", kind: "money", hint: "In Canadian dollars. Other currencies follow the day's rate." }, { id: "costPrice", label: "It cost you", kind: "money" },
      { id: "chargeTax", label: "Charge sales tax", kind: "switch" }, { id: "manualCurrencyOverrides", label: "My own US and euro prices", kind: "switch", hint: own ? "For you to look at. Shoppers still pay the day's rate." : undefined },
      own && { id: "usdPrice", label: "Price in US dollars", kind: "money" }, own && { id: "eurPrice", label: "Price in euros", kind: "money" }, own && { id: "usdCostPrice", label: "Cost in US dollars", kind: "money" }, own && { id: "eurCostPrice", label: "Cost in euros", kind: "money" }]} /></div>
    <Sec title="Sale" />
    <div className={GROUP}>
      <Toggle t="On sale" d={f.isOnSale ? (sale === "scheduled" ? `Starts ${f.saleStartsAt}` : sale === "ended" ? "Its last day has passed" : `People see ${money(n("salePrice"))} and the old price crossed out`) : undefined} on={!!f.isOnSale} onChange={(isOnSale) => put({ isOnSale })} />
      {f.isOnSale && <>
        <div className="opts up1">{[10, 20, 30, 50].map((p) => <button type="button" key={p} aria-pressed={n("salePrice") === off(p)} onClick={() => put({ salePrice: off(p) })}>{p}% off</button>)}</div>
        <PartFields f={f} put={put} wrong={{ salePrice: n("salePrice") >= n("retailPrice") ? "That isn't lower than the price." : "", saleEndsAt: saleWindowProblem(f) }} fields={[
          { id: "salePrice", label: "Sale price", kind: "money" }, own && { id: "usdSalePrice", label: "Sale in US dollars", kind: "money" }, own && { id: "eurSalePrice", label: "Sale in euros", kind: "money" },
          { id: "saleStartsAt", label: "First day", kind: "date", hint: "Empty starts it now." }, { id: "saleEndsAt", label: "Last day", kind: "date", hint: "Empty keeps it going." }]} />
      </>}
    </div>
  </>;
}

/* ── Copies, selling early, postage ────────────────────────────────── */

const COUNTED = { linked: "The inventory app counts this one, and the site follows it.", unknown: "Couldn't check whether the inventory app counts this one, so its number can't be changed here now." };
function Stock({ f, put, counted, wait }: PartProps) {
  const ph = usePh(), { data: profiles } = useLoad<any[]>("shipping-profiles", () => adminApi.getShippingProfiles());
  const gift = isGiftCardProduct(f), set = isBoxSet(f), eds = (f.variants || []).length > 0, mine = counted(null), file = isDigitalFormat(f.format), date = publishDateInput(f.publishDate);
  const upload = async (picked: FileList | null) => {
    const one = picked?.[0]; if (!one) return;
    wait("Putting the file up");
    try { put({ ...(await storeDownload(one)), digitalFileUrl: "" }); ph.toast("The file is up. Save to use it"); } catch { ph.toast("The file didn't go up. Try again", { bad: true }); } finally { wait(""); }
  };
  if (gift) return <Say>Gift cards have no stock and nothing to post. Each one sold makes its own code.</Say>;
  return <>
    {set ? <Say>A set has no copies of its own. Each one sold takes the books inside it.</Say> : <>
      {mine && <Say>{COUNTED[mine]} {many(Number(f.stockLevel) || 0, "copy", "copies")} now.</Say>}
      {eds && <Say>{many(Number(f.stockLevel) || 0, "copy", "copies")}, added up from its editions.</Say>}
      <div className={GROUP}><PartFields f={f} put={put} fields={[
        { id: "trackInventory", label: "Count the copies", kind: "switch" }, f.trackInventory && !mine && !eds && { id: "stockLevel", label: "Copies left", kind: "number" },
        f.trackInventory && { id: "allowBackorder", label: "Keep selling when it's gone", kind: "switch", hint: "People wait for the next print." }, { id: "shelfLocation", label: "Where it sits", placeholder: "Shelf B2", hint: "Shown when you pack." }]} /></div></>}
    <Sec title="Before it's out" />
    <div className={GROUP}>
      <Toggle t="Coming soon" d="Readers can't buy it yet. They leave an email, and get “Out now” when you turn this off." on={!!f.comingSoon} onChange={(comingSoon) => put({ comingSoon, ...(comingSoon ? { preorder: false } : {}) })} />
      <Toggle t="Take orders before it's out" d="They pay now. On its day it becomes a normal book." on={!!f.preorder} onChange={(preorder) => put({ preorder, ...(preorder ? { comingSoon: false } : {}) })} />
      {(f.comingSoon || f.preorder) && <PartFields f={f} put={put} wrong={{ publishDate: date.ok && !(f.preorder && date.value && date.value.length !== 10) ? "" : "Use the full day, like 2026-05-14." }} fields={[{ id: "publishDate", label: "Out on", placeholder: "2026-05-14", hint: "Empty says the day isn't known yet." }]} />}
      {(f.comingSoon || f.preorder) && f.status !== "published" && <Say icon="eye">Readers see this once the book is on the site.</Say>}
    </div>
    <Sec title="Postage" />
    <div className={GROUP}>{profiles ? <PartFields f={{ ...f, shippingProfileId: f.shippingProfileId || usual(profiles) }} put={put} fields={[{ id: "shippingProfileId", label: "Postage prices it uses", kind: "pick", options: profiles.map((p) => [p.id, p.name] as [string, string]) }]} /> : <p className="quiet">Reading your postage prices</p>}</div>
    {file && <><Sec title="The file people get" /><List>
      {f.digitalFileName ? <Row lo wrap t={String(f.digitalFileName).replace(/^\d{10,}-/, "")} d="Only people who paid can open it" end="Remove" next={false} onClick={() => ph.openSheet({ title: "Remove the file?", node: <Sure danger yes="Remove it" text="Once you save, buyers have nothing to download until you put a new one up." run={() => ph.closeSheet(() => put({ digitalFileName: "", digitalFileUrl: "", digitalFilePath: "" }))} /> })} />
        : <FileRow t="Put the file up" accept={f.format.includes("PDF") ? ".pdf" : f.format.includes("EPUB") ? ".epub" : ".mp3,.m4a,.zip"} onFiles={(x) => { void upload(x); }} />}</List></>}
  </>;
}
/** The profile a book uses when it names none. */
const usual = (profiles: any[]) => (profiles.find((p) => p.id === "general-profile") || profiles[0])?.id || "";

/* ── When it shows ─────────────────────────────────────────────────── */

function Shows({ f, put }: PartProps) {
  const issues = catalogPublishIssues(f);
  return <>
    <div className={GROUP}><PartFields f={f} put={put} fields={[
      { id: "status", label: "Now", kind: "pick", options: [["draft", "Only you can see it"], ["published", "On the site"], ["archived", "Put away"]] },
      { id: "scheduleDate", label: "Put it on by itself", kind: "date", hint: f.scheduleDate ? "It has to be set to “On the site” as well." : "Empty shows it as soon as it's on the site." }, { id: "isFeatured", label: "On the home page", kind: "switch" }]} /></div>
    {issues.length > 0 && <><Sec title="Worth a look first" /><List>{issues.map((i) => <Row key={i.key} lo wrap t={i.message} end={i.blocking ? "Needed" : ""} />)}</List></>}
  </>;
}

/* ── One part: its top, its Save, and what stops it ────────────────── */

const PARTS: Record<string, { t: string; C: ComponentType<PartProps>; tabs: BookTab[]; gift?: false }> = {
  words: { t: "Name and words", C: Words, tabs: ["details"] }, facts: { t: "Details", C: Facts, tabs: [] }, photos: { t: "Photos", C: Photos, tabs: ["media"] },
  price: { t: "Price and sale", C: Price, tabs: ["pricing"], gift: false }, stock: { t: "Copies and postage", C: Stock, tabs: ["inventory"] }, editions: { t: "Editions", C: Editions, tabs: ["editions"] },
  extras: { t: "Extras and sets", C: Extras, tabs: ["boxset", "addons"], gift: false }, filed: { t: "Categories and tags", C: Categories, tabs: ["organize"] }, google: { t: "On Google", C: Google, tabs: ["seo"] },
  asks: { t: "Your own questions", C: Asks, tabs: ["more"] }, shows: { t: "When it shows", C: Shows, tabs: [] },
};
/** The part that fixes a problem. */
const partOf = (p: Pick<BookProblem, "tab" | "field">) => (p.field === "publishDate" || p.field === "isbn" ? "facts" : Object.keys(PARTS).find((k) => PARTS[k].tabs.includes(p.tab)) || "words");

export function BookEdit({ arg }: { arg: string }) {
  const [id, part = ""] = arg.split("/"), ph = usePh(), { books, ready, failed } = useBooks(), b = books.find((x) => x.id === id);
  if (!b) return <Screen top={<PageTop />}>{!ready ? <Waiting label="Loading the book" /> : failed ? <Failed what="This book" retry={() => { void loadBooks(); }} /> : <Big title="Not here" sub="This book isn't on your website any more." />}</Screen>;
  return PARTS[part] ? <Part key={arg} b={b} part={part} books={books} ph={ph} /> : <Everything b={b} books={books} ph={ph} />;
}

function Part({ b, part, books, ph }: { b: any; part: string; books: any[]; ph: PhoneApp }) {
  const { rates } = useCurrency(), { t, C } = PARTS[part];
  const [was] = useState(() => bookForm(b)), [f, setF] = useState(() => bookForm(b)), [busy, setBusy] = useState(""), [done, setDone] = useState(false), [wrong, setWrong] = useState<BookProblem[]>([]);
  const [links, setLinks] = useState<InventoryLinks | null>({});
  useEffect(() => { inventoryLinkApi.links().then(setLinks).catch(() => setLinks(null)); }, []);
  const dirty = !done && editorDirty(f, was);
  useSettingsDirty(`phone-book-${b.id}-${part}`, dirty);
  const put: Put = (p) => { setWrong([]); setF((x: any) => (typeof p === "function" ? p(x) : { ...x, ...p })); };
  const whole = (tab?: string) => { if (dirty) { ph.toast("Save or leave this first", { bad: true }); return; } ph.admin.editBook(b, tab); };
  const send = async () => {
    setBusy("Saving");
    try {
      // The figures kept for reference follow a price that moved, as they do in the editor.
      const moved = ["retailPrice", "costPrice", "salePrice"].some((k) => !sameValue(f[k], was[k])), priced = !f.manualCurrencyOverrides;
      const next = { ...(priced && moved ? referencePrices(f, rates) : f) };
      if (priced && !sameValue(f.variants, was.variants)) next.variants = editionReferencePrices(next.variants, rates);
      const says = await savePart(b.id, next, was, books);
      await loadBooks();
      flushSync(() => setDone(true)); // nothing is unsaved by the time it goes back
      const bad = says.find((s) => s.bad), also = says[0];
      ph.toast(bad?.text || also?.text || "Saved", bad ? { bad: true } : {});
      window.setTimeout(ph.back, 0);
    } catch (e) { ph.toast(plainError(e, "It wasn't saved. What you typed is still here"), { bad: true }); setBusy(""); }
  };
  const save = () => {
    const found = bookProblems(f, { bookId: b.id, catalog: books });
    setWrong(found);
    if (found.length) { ph.toast(found.length === 1 ? found[0].text : `${found.length} things need fixing first`, { bad: true }); return; }
    if (!needsPublishReview(f, was)) { void send(); return; }
    const issues = catalogPublishIssues(f), stop = issues.some((i) => i.blocking), list = issues.map((i) => <span key={i.key} className="blk" style={{ marginBottom: 6 }}>{i.message}</span>);
    ph.openSheet({ title: stop ? "It can't go on the site yet" : "Put it on the site?", node: stop ? <InSheet foot={<Btn k full onClick={() => ph.closeSheet()}>Back to it</Btn>}>{list}</InSheet>
      : <Sure yes="Save it" no="Not yet" text={<>{list}<span className="blk b6">Readers see it as soon as you press this.</span></>} run={() => ph.closeSheet(() => { void send(); })} /> });
  };
  return (
    <Screen top={<PageTop title={part === "editions" && isGiftCardProduct(f) ? "Amounts" : t} />} foot={<Btn k full busy={!!busy} disabled={!dirty || !ph.online} onClick={save}>{busy || "Save"}</Btn>}>
      {wrong.map((p) => <Say key={p.text} tone="hot" icon="alert">{p.text}{partOf(p) !== part && ` It's under ${PARTS[partOf(p)].t}.`}</Say>)}
      <C f={f} was={was} id={b.id} put={put} books={books} rates={rates} whole={whole} wait={setBusy} counted={(v) => (!links ? "unknown" : isStockLinked(links, b.id, v) ? "linked" : "")} />
    </Screen>
  );
}

/* ── All of them in one list ───────────────────────────────────────── */

const short = (words: string[]) => words.filter(Boolean).join(", ");
function Everything({ b, books, ph }: { b: any; books: any[]; ph: PhoneApp }) {
  const authors = useAuthors(), f = useMemo(() => bookForm(b), [b]), gift = isGiftCardProduct(f), checks = bookChecklist(f), left = checks.filter((c) => !c.ok), eds = f.variants.length, shown = shownPhotos(f.photos).length, hid = f.photos.length - shown;
  const says: Record<string, string> = {
    words: bookAuthor(b, authors) || "No author yet", facts: short([f.format, f.pageCount ? `${f.pageCount} pages` : "", f.dimensions]), photos: f.photos.length ? `${shown}${hid ? `, and ${hid} hidden` : ""}` : "None yet",
    price: f.isOnSale ? `On sale for ${money(Number(f.salePrice) || 0)}` : money(Number(f.retailPrice) || 0), stock: gift ? "Nothing to post" : f.trackInventory ? `${Number(f.stockLevel) || 0} left` : "Not counted",
    editions: eds ? f.variants.map((v: any) => v.name || "No name").join(", ") : "One, as it is", extras: isBoxSet(f) ? `A set of ${f.bundleItems.length}` : f.addOns.length ? f.addOns.map((a: any) => a.label).join(", ") : "None",
    filed: short([...f.categories, ...f.tags]) || "Nowhere yet", google: f.metaDescription ? "Has its own words" : "Uses the book's words", asks: many(Object.keys(f.custom || {}).length, "answer"), shows: f.status === "published" ? (f.scheduleDate ? `From ${f.scheduleDate}` : "On the site") : f.status === "archived" ? "Put away" : "Only you can see it",
  };
  const copy = async () => { try { const c: any = await adminApi.duplicateBook(b.id); await loadBooks(); ph.toast("A copy is ready. Give it its own ISBN and copies"); ph.go(bookPartAt(c.id)); } catch (e) { ph.toast(plainError(e, "It wasn't copied"), { bad: true }); } };
  const remove = () => {
    const used = bookReferences([b.id], books)[0];
    ph.openSheet({ title: `Delete ${b.title || "this book"}?`, node: <Sure danger yes="Delete it" text={<>Its page, words and photos go for good. Orders that have it stay.{used && ` It's also in ${used.usedBy.join(", ")}, which will lose it.`}</>}
      run={async () => { try { await adminApi.deleteBook(b.id); await loadBooks(); ph.closeSheet(() => { ph.toast("Deleted"); ph.go("#catalog"); }); } catch (e) { ph.toast(plainError(e, "It wasn't deleted"), { bad: true }); } }} /> });
  };
  const ICON = { words: "pencil", facts: "doc", photos: "image", price: "tag", stock: "box", editions: "layers", extras: "gift", filed: "grid", google: "search", asks: "help", shows: "cal" } as const;
  return (
    <Screen top={<PageTop />} foot={<Btn k full onClick={() => ph.go(bookAt(b.id))}>Back to the book</Btn>}>
      <Big title={b.title || "No name yet"} sub={left.length ? `${checks.length - left.length} of ${checks.length} ready. Still missing:` : "Everything is filled in"} />
      <div className="segs up">{checks.map((c) => <i key={c.label} className={c.ok ? "y" : "h"} />)}</div>
      {left.length > 0 && <Chips label="Still missing" items={left.map((c) => [partOf(c), c.label] as [string, string])} onChange={(p) => ph.go(bookPartAt(b.id, p))} />}
      <List>{Object.entries(PARTS).filter(([, p]) => !gift || p.gift !== false).map(([k, p]) => <Row key={k} icon={ICON[k as keyof typeof ICON]} t={k === "editions" && gift ? "Amounts" : p.t} d={says[k]} onClick={() => ph.go(bookPartAt(b.id, k))} />)}</List>
      <div className="gap" />
      <List>
        <Row lo icon="layers" t="Make another like it" onClick={() => { void copy(); }} />
        <Row lo icon="sliders" t="The whole editor, as on a computer" onClick={() => ph.admin.editBook(b)} />
        <Row lo bad icon="bin" t="Delete it" onClick={remove} />
      </List>
    </Screen>
  );
}

/* ── A new book ────────────────────────────────────────────────────── */

export function BookNew() {
  const ph = usePh(), { rates } = useCurrency(), { books } = useBooks(), { data: profiles } = useLoad<any[]>("shipping-profiles", () => adminApi.getShippingProfiles());
  const [f, setF] = useState(blankBook), [busy, setBusy] = useState(""), [done, setDone] = useState(false), file = isDigitalFormat(f.format), put: Put = (p) => setF((x: any) => (typeof p === "function" ? p(x) : { ...x, ...p }));
  useSettingsDirty("phone-book-new", !done && !sameValue(f, blankBook()));
  const save = async () => {
    const form = referencePrices({ ...f, slug: slugifyTitle(f.title), shippingProfileId: usual(profiles || []), ...(file ? { trackInventory: false } : {}) }, rates), found = bookProblems(form, { catalog: books });
    if (found.length) { ph.toast(found[0].text, { bad: true }); return; }
    setBusy("Saving");
    try { const made: any = await adminApi.createBook(bookToSave(form)); await loadBooks(); flushSync(() => setDone(true)); ph.toast("Added. Only you can see it"); window.setTimeout(() => ph.go(bookPartAt(made.id), true), 0); }
    catch (e) { ph.toast(plainError(e, "It wasn't added. What you typed is still here"), { bad: true }); setBusy(""); }
  };
  return (
    <Screen top={<PageTop close title="A new book" />} foot={<Btn k full busy={!!busy} disabled={!String(f.title).trim() || !ph.online} onClick={() => { void save(); }}>{busy === "Saving" ? "Saving" : "Add it"}</Btn>}>
      <div className={GROUP}>
        <PartFields f={f} put={put} fields={[{ id: "isbn", label: "ISBN, if it has one", placeholder: "978…" }]} wrong={{ isbn: isbnWarning(f.isbn) }} />
        {String(f.isbn).trim() && <><Btn full s icon="spark" busy={busy === "Looking"} onClick={() => { setBusy("Looking"); void isbnFill(ph, f, put).catch(() => ph.toast("Couldn't look it up", { bad: true })).finally(() => setBusy("")); }}>Fill the rest in from it</Btn><div className="gap" /></>}
        <PartFields f={f} put={put} fields={[{ id: "title", label: "Name of the book", max: 300 }, { id: "subtitle", label: "Who made it" }, { id: "retailPrice", label: "Price", kind: "money", hint: "In Canadian dollars." },
          { id: "format", label: "What it is", kind: "pick", options: BOOK_FORMATS.map((x) => [x, x] as [string, string]) }, !file && { id: "stockLevel", label: "Copies you have", kind: "number" }]} />
      </div>
      <Say icon="eye">It stays hidden until you put it on the site. Photos and the rest come next.</Say>
      <List><Row lo icon="gift" t="A gift card to sell" d="Opens the editor as on a computer" onClick={() => { if (sameValue(f, blankBook())) ph.admin.addBook(); else ph.toast("Add this book or close it first", { bad: true }); }} /></List>
    </Screen>
  );
}
