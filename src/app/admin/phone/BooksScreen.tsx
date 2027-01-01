// Books: the catalogue as covers, with what each one is doing on the site.
import { useMemo, useState } from "react";
import { bookAuthor, matchesStatus, priceInfo, publicationState, stockInfo } from "../catalogList";
import { compareShopOrder } from "../../features/site/shopOrder";
import { smallPhotoUrl } from "../../features/site/photoSources";
import { Big, Btn, Chips, Failed, FindBox, List, Pic, Row, Screen, TabTop, Waiting, usePh } from "./kit";
import { loadBooks, useAuthors, useBooks } from "./phoneData";
import { many } from "./orderWork";
import { at, bookAt, full } from "./phoneRoute";

export const coverOf = (b: any, width = 480) => smallPhotoUrl(b?.photos?.[0], width) || b?.photoUrl || b?.coverImage || "";
/** What a book is doing on the site, in two or three words. */
export function standing(b: any, byId?: Map<string, any>): { words: string; quiet: boolean } {
  const state = publicationState(b);
  if (state === "draft") return { words: "Not on the site", quiet: true };
  if (state === "archived") return { words: "Put away", quiet: true };
  if (state === "scheduled") return { words: "Shows later", quiet: true };
  const stock = stockInfo(b, (id) => byId?.get(id));
  return stock.kind === "soldout" ? { words: "Sold out", quiet: false } : { words: priceInfo(b).text.replace(/\.00\b/g, ""), quiet: false };
}
type Show = "all" | "sale" | "out" | "low" | "draft" | "ahead";

export function BooksScreen() {
  const ph = usePh();
  const { books, ready, failed } = useBooks();
  const authors = useAuthors();
  const [show, setShow] = useState<Show>("all");
  const [q, setQ] = useState("");
  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const kind = useMemo(() => new Map(books.map((b) => [b.id, { on: publicationState(b) === "published", stock: stockInfo(b, (id) => byId.get(id)).kind }])), [books, byId]);
  const is = (b: any, s: Show) => { const k = kind.get(b.id)!; return s === "all" || (s === "sale" ? k.on && k.stock !== "soldout" : s === "out" ? k.on && k.stock === "soldout" : s === "low" ? k.on && k.stock === "low" : s === "draft" ? !k.on : matchesStatus(b, "Pre-order")); };
  const count = (s: Show) => books.filter((b) => is(b, s)).length;
  const words = q.trim().toLowerCase();
  const list = useMemo(() => books.filter((b) => is(b, show) && (!words || [b.title, b.isbn, b.sku, bookAuthor(b, authors)].join(" ").toLowerCase().includes(words)))
    .sort((a, b) => compareShopOrder(a, b) || String(b.createdAt || "").localeCompare(String(a.createdAt || ""))), [books, show, words, authors, kind]);
  const sides: any[][] = [[], []]; list.forEach((b, i) => sides[i % 2].push(b));
  const out = count("out");
  return (
    <Screen top={<TabTop title="Books" />}>
      <Big title={ready ? `${count("sale")} on sale` : "Books"} sub={ready ? [out ? `${out} sold out` : "", count("draft") ? `${count("draft")} not on the site` : ""].filter(Boolean).join(", ") || "All of them are on the site" : ""} />
      {failed ? <Failed what="Your books" retry={() => { void loadBooks(); }} /> : !ready ? <Waiting label="Loading your books" /> : <>
        <FindBox label="Name, author or ISBN" value={q} onChange={setQ} />
        <Chips<Show> label="Which books" value={show} onChange={setShow} items={[["all", "All"], ["sale", "On sale"], ["low", "Running low", count("low")], ["out", "Sold out", out], ["draft", "Not on the site", count("draft")], ["ahead", "Ordered ahead", count("ahead")]].filter((c) => c[0] === "all" || c[0] === "sale" || c[2]) as any} />
        {list.length ? <div className="cols">{sides.map((side, n) => <div key={n}>{side.map((b) => { const s = standing(b, byId); return (
          <button type="button" key={b.id} className={cx2(s.quiet)} onClick={() => ph.go(bookAt(b.id))}><Pic c="cover" src={coverOf(b)} name={b.title} /><span className="x"><span className="t">{b.title || "No name yet"}</span><span className="d"><span>{s.words}</span></span></span></button>); })}</div>)}</div>
          : <p className="quiet">{words ? "No book matches that." : "No books here."}</p>}
        <Btn full k icon="plus" onClick={() => ph.go(at("book-new"))}>Add a book</Btn>
        <div className="gap2" />
        <List>
          <Row icon="tally" t="Stock" d="Counts, and what runs out next" onClick={() => ph.go("#inventory")} />
          <Row icon="tag" t="Many at once" d="Prices, categories, and books from a file" onClick={() => ph.go(full("catalog"))} />
          <Row icon="rocket" t="Launches" onClick={() => ph.go("#launches")} />
          <Row icon="percent" t="Discounts" onClick={() => ph.go("#discounts")} />
          <Row icon="search" t="On Google" onClick={() => ph.go("#seo")} />
          <Row icon="bag" t="Books people wait for" onClick={() => ph.go(at("waitlist"))} />
        </List>
        <p className="sm" style={{ textAlign: "center", marginTop: 16 }}>{many(books.length, "book")} in all</p>
      </>}
    </Screen>
  );
}
const cx2 = (quiet: boolean) => `tile${quiet ? " no" : ""}`;
