// One book on the site: its cover, what it costs, how many are left, and a way into every detail.
import { useEffect, useMemo, useState } from "react";
import { adminApi } from "../api";
import { bookAuthor, inlineEditable, priceInfo, publicationState, stockInfo } from "../catalogList";
import { catalogPublishIssues } from "../catalogPublishReview";
import { inventoryApi } from "../inventoryApi";
import { liveStockOf } from "../inventoryInsights";
import { inventoryLinkApi } from "../inventoryLinkApi";
import { isStockLinked, type InventoryLinks } from "../inventoryLink";
import { resolveProductRoutes } from "../../features/site/productRoutes";
import { plainError } from "../plainError";
import { Big, Btn, Failed, Form, InSheet, Keypad, LinkBtn, List, PageTop, Pic, Row, Round, Say, Screen, Sec, Sure, Toggle, Waiting, usePh } from "./kit";
import { loadBooks, useAuthors, useBooks, useOrders } from "./phoneData";
import { coverOf } from "./BooksScreen";
import { many } from "./orderWork";
import { isRealPaidOrder } from "../overview/overviewInsights";
import { at, full } from "./phoneRoute";

const strip = (html: string) => { const d = document.createElement("div"); d.innerHTML = String(html || "").replace(/<(br|\/p|\/li|\/h\d)[^>]*>/gi, "$& "); return (d.textContent || "").replace(/\s+/g, " ").trim(); };

export function BookScreen({ arg: id }: { arg: string }) {
  const ph = usePh();
  const { books, ready, failed } = useBooks();
  const authors = useAuthors(), { orders } = useOrders();
  const b = books.find((x) => x.id === id);
  const [links, setLinks] = useState<InventoryLinks>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { inventoryLinkApi.links().then(setLinks).catch(() => setLinks({})); }, []);
  const byId = useMemo(() => new Map(books.map((x) => [x.id, x])), [books]);
  const slug = useMemo(() => (b ? (resolveProductRoutes(books).find((x: any) => x.id === id) as any)?.slug || id : id), [books, id]);
  const sold = useMemo(() => orders.filter(isRealPaidOrder).reduce((n, o) => n + (o.items || []).filter((i: any) => (i?.id || i?.bookId) === id).reduce((m: number, i: any) => m + (Number(i.quantity) || 0), 0), 0), [orders, id]);
  if (!b) return <Screen top={<PageTop />}>{!ready ? <Waiting label="Loading the book" /> : failed ? <Failed what="This book" retry={() => { void loadBooks(); }} /> : <Big title="Not here" sub="This book isn't on your website any more." />}</Screen>;

  const live = publicationState(b), on = live === "published", stock = stockInfo(b, (x) => byId.get(x)), plain = inlineEditable(b), linked = isStockLinked(links, b.id, null), editions = Array.isArray(b.variants) ? b.variants.length : 0;
  const url = `${import.meta.env.BASE_URL}books/${encodeURIComponent(slug)}`, words = strip(b.description), todo = catalogPublishIssues(b);
  /** Saves one thing and says so. What is on the site changes at once. */
  const save = async (patch: Record<string, any>, said: string, undo?: Record<string, any>) => {
    await adminApi.updateBook(b.id, { title: b.title, ...patch }, b);
    await loadBooks();
    ph.toast(said, undo ? { label: "Undo", run: () => { adminApi.updateBook(b.id, { title: b.title, ...undo }).then(loadBooks).then(() => ph.toast("Put back")).catch((e) => ph.toast(plainError(e, "Couldn't put it back"), { bad: true })); } } : {});
  };
  const edit = (tab?: string) => ph.admin.editBook(b, tab);
  const price = () => plain ? ph.openSheet({ title: "Price", node: <Keypad dot before="CA$" start={Number(b.retailPrice) ? String(Number(b.retailPrice)) : ""} max={7} button="Save" sub={b.isOnSale ? `It's on sale for ${priceInfo(b).text} today` : "What readers pay, before tax"}
    save={async (n) => { const v = Math.round(n * 100) / 100; if (!(v >= 0)) return "Type a price."; if (b.isOnSale && Number(b.salePrice) >= v) return `The sale price, CA$${Number(b.salePrice).toFixed(2)}, would be higher. Change that first.`; const was = b.retailPrice; await save({ retailPrice: v }, "Saved. It's on the site", { retailPrice: was }); ph.closeSheet(); }} /> }) : edit(editions ? "editions" : "pricing");
  const copies = () => {
    if (linked) { ph.openSheet({ title: "Counted in the inventory app", node: <InSheet foot={<LinkBtn k full href={`https://lyricalmyricalbooks.github.io/lyrical-inventory/`}>Open the inventory app</LinkBtn>}><p>This book's copies are counted there, and the website follows. Change the count there.</p></InSheet> }); return; }
    if (!plain) { edit(editions ? "editions" : "inventory"); return; }
    if (!b.trackInventory) { edit("inventory"); return; }
    const from = liveStockOf(b, null) ?? 0;
    ph.openSheet({ title: "Copies left", node: <Keypad start={String(from)} max={5} button="Save" sub={`${many(from, "copy", "copies")} on the site now`} save={async (n) => {
      const r = await inventoryApi.adjustStock(b.id, null, { kind: "set", to: Math.round(n), expected: from }, { reason: "Count correction", title: b.title });
      if (!r.ok) return r.reason === "conflict" ? `It changed to ${r.live} while you typed, perhaps a sale. Check the number and save again.` : r.reason === "linked" ? "This one is counted in the inventory app. Change it there." : "This book isn't counted, so its copies can't change here.";
      await loadBooks(); ph.closeSheet(() => ph.toast(`${many(Math.round(n), "copy", "copies")} left`));
    }} /> });
  };
  const name = () => ph.openSheet({ title: "Name", node: <Form fields={[{ id: "title", label: "Name of the book", required: true, max: 300 }]} start={{ title: b.title || "" }} save={async (v) => { const was = b.title; await adminApi.updateBook(b.id, { title: v.title.trim() }, b); await loadBooks(); ph.closeSheet(() => ph.toast("Saved. It's on the site", { label: "Undo", run: () => { void adminApi.updateBook(b.id, { title: was }).then(loadBooks); } })); }} /> });
  const showIt = async (yes: boolean) => {
    const stop = todo.filter((i) => i.blocking);
    if (yes && stop.length) { ph.toast(stop[0].message, { bad: true }); return; }
    const change = async () => { setBusy(true); try { await adminApi.updateBook(b.id, { status: yes ? "published" : "draft" }); await loadBooks(); ph.closeSheet(() => ph.toast(yes ? "It's on the site" : "Taken off the site")); } catch (e) { ph.closeSheet(() => ph.toast(plainError(e, "Couldn't change that"), { bad: true })); } finally { setBusy(false); } };
    ph.openSheet(yes ? { title: "Put it on the site?", node: <Sure yes="Put it on" no="Not yet" text={todo.length ? <>{todo.map((i) => <span key={i.key} className="blk" style={{ marginBottom: 6 }}>{i.message}</span>)}<span className="blk b6" style={{ marginTop: 10 }}>You can put it on the site without these.</span></> : "Readers can find it and buy it straight away."} run={change} /> }
      : { title: "Take it off the site?", node: <Sure yes="Take it off" text="Readers can't find or buy it. Its words, photos, copies and orders are kept." run={change} /> });
  };
  return (
    <Screen cls="bk" top={<PageTop right={<Round n="eye" label="See it on the site" onClick={() => window.open(url, "_blank", "noopener")} />} />}
      foot={<><Btn w icon="send" onClick={() => { void share(ph, b, url); }}>Share</Btn><Btn k w onClick={() => edit()}>Edit everything</Btn></>}>
      <div className="hero"><Pic src={coverOf(b, 900)} name={b.title} eager /><button type="button" className="b s photos" onClick={() => edit("media")}>Photos</button></div>
      <div className="lift">
        {!on && <Say tone="hot" icon="eye">{live === "scheduled" ? "It shows on the site on its own day." : live === "archived" ? "It's put away, so readers don't see it." : "Only you can see it. It isn't on the site yet."}</Say>}
        <List>
          <Row t={b.title || "No name yet"} d={bookAuthor(b, authors) || "No author yet"} onClick={name} wrap />
          <Row t={priceInfo(b).text} d={b.isOnSale && priceInfo(b).was ? `On sale, was CA$${priceInfo(b).was!.toFixed(2)}` : editions ? `${many(editions, "edition")}, each with its price` : "Price"} onClick={price} />
          <Row t={stock.kind === "untracked" ? "Not counted" : stock.kind === "giftcard" ? "Gift card" : stock.kind === "soldout" ? "None left" : `${many(stock.count, "copy", "copies")} left`} d={linked ? "Counted in the inventory app" : stock.kind === "backorder" ? "Still sells when they run out" : "Copies"} onClick={copies} />
          <Row wrap t={words ? `${words.slice(0, 110)}${words.length > 110 ? "…" : ""}` : "No words yet"} d="What readers read" onClick={() => edit("details")} />
        </List>
        <div className="gap" />
        <List><Toggle t="On the website" on={on} busy={busy} onChange={(v) => { void showIt(v); }} /></List>
        <div className="gap" />
        <div className="nums"><div><b>{sold}</b><span>sold lately</span></div><div><b>{todo.length ? todo.length : "All"}</b><span>{todo.length ? "to fill in" : "filled in"}</span></div></div>
        <Sec title="More about it" />
        <List>
          {([["Editions", "editions", editions || ""], ["Sale price, cost and tax", "pricing", b.isOnSale ? "On sale" : ""], ["Copies and ordering ahead", "inventory", ""], ["Signing, wrapping and extras", "addons", ""], ["A set of books", "boxset", ""], ["Size, paper and ISBN", "details", ""], ["Shelves and tags", "organize", ""], ["On Google", "seo", ""], ["Everything else", "more", ""]] as Array<[string, string, any]>).map(([t, tab, end]) => <Row key={t} lo t={t} end={end} onClick={() => edit(tab)} />)}
          <Row lo t="Its launch" onClick={() => ph.go(`#launches/${encodeURIComponent(b.id)}`)} />
          <Row lo t="Who waits for it" onClick={() => ph.go(at("waitlist", b.id))} />
          <Row lo t="Its reviews" onClick={() => ph.go(full("reviews"))} />
        </List>
      </div>
    </Screen>
  );
}
/** The phone's own share screen, or the link copied when it has none. */
async function share(ph: ReturnType<typeof usePh>, b: any, path: string) {
  const url = new URL(path, window.location.origin).href;
  try { if (navigator.share) { await navigator.share({ title: b.title, url }); return; } } catch (e: any) { if (e?.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(url); ph.toast("Link copied"); } catch { ph.toast("Couldn't copy the link", { bad: true }); }
}
