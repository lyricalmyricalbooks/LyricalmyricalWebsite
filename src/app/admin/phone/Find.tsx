// Find anything: an order, a book, a person, or a page of the admin, from one box.
import { useEffect, useMemo, useState } from "react";
import { bookAuthor } from "../catalogList";
import { matchCustomers, matchOrders } from "../globalSearch";
import { getOrdersCached, peekOrders } from "../ordersCache";
import { INVENTORY_APP_URL, inventorySearchUrl } from "../appSwitch";
import { Clear, FindBox, List, PageTop, Pic, Row, Screen, Sec, Who, usePh } from "./kit";
import { useAuthors, useBooks } from "./phoneData";
import { coverOf, standing } from "./BooksScreen";
import { OrderRow } from "./OrdersScreen";
import { findPlaces, GROUPS } from "./places";
import { at, bookAt } from "./phoneRoute";

export function Find({ arg }: { arg: string }) {
  const ph = usePh();
  const [q, setQ] = useState(arg);
  const { books } = useBooks(), authors = useAuthors();
  const [orders, setOrders] = useState<any[]>(peekOrders() || []);
  useEffect(() => { getOrdersCached({ scope: "all" }).then(setOrders).catch(() => {}); }, []);
  const w = q.trim().toLowerCase();
  const found = useMemo(() => w.length < 2 ? null : {
    books: books.filter((b) => [b.title, b.isbn, b.sku, bookAuthor(b, authors)].join(" ").toLowerCase().includes(w)).slice(0, 5),
    orders: matchOrders(orders, w), people: matchCustomers(orders, w), places: findPlaces(w),
  }, [w, books, orders, authors]);
  const none = found && !found.books.length && !found.orders.length && !found.people.length && !found.places.length;
  return (
    <Screen top={<PageTop close title="Find" />}>
      <FindBox auto label="A name, a book, an order, a setting" value={q} onChange={setQ} />
      {!found ? <><Sec title="Places" /><List>{GROUPS.flatMap((g) => g.items).slice(0, 8).map((p) => <Row lo key={p.t} icon={p.icon} t={p.t} onClick={() => ph.go(p.to)} />)}<Row lo icon="grid" t="Everything else" onClick={() => ph.go(at("more"))} /></List></>
        : none ? <Clear title="Nothing matches" sub="Try fewer letters, or part of an email." /> : <>
          {found.places.length > 0 && <List label="Places">{found.places.map((p) => <Row lo key={p.t} icon={p.icon} t={p.t} onClick={() => ph.go(p.to)} />)}</List>}
          {found.orders.length > 0 && <><Sec title="Orders" /><List>{found.orders.map((o) => <OrderRow key={o.id} o={o} />)}</List></>}
          {found.books.length > 0 && <><Sec title="Books" /><List>{found.books.map((b) => <Row key={b.id} pic={<Pic c="th" src={coverOf(b, 160)} name={b.title} />} t={b.title} d={standing(b).words} onClick={() => ph.go(bookAt(b.id))} />)}</List></>}
          {found.people.length > 0 && <><Sec title="People" /><List>{found.people.map((p) => <Row key={p.email} pic={<Who name={p.name || p.email} />} t={p.name || p.email} d={p.name ? p.email : ""} onClick={() => ph.go(at("reader", p.email.toLowerCase()))} />)}</List></>}
        </>}
      {w && <><div className="gap" /><List><Row lo icon="spark" t={`Ask the assistant “${q.trim()}”`} onClick={() => ph.go(at("assistant", q.trim()))} /><Row lo icon="books" t={`Look for “${q.trim()}” in the inventory app`} href={inventorySearchUrl(q) || INVENTORY_APP_URL} /></List></>}
    </Screen>
  );
}
