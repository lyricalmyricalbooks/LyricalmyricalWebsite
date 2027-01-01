// Who asked to be told when a book is back.
import { useEffect, useMemo, useState } from "react";
import { adminApi } from "../api";
import { Big, Clear, Failed, List, PageTop, Pic, Row, Screen, Waiting, usePh } from "./kit";
import { useBooks } from "./phoneData";
import { coverOf } from "./BooksScreen";
import { dayWords, many } from "./orderWork";
import { at } from "./phoneRoute";

export function Waitlist({ arg }: { arg: string }) {
  const ph = usePh();
  const { books } = useBooks();
  const [rows, setRows] = useState<any[] | null>(null);
  const [failed, setFailed] = useState(false);
  const read = () => { setFailed(false); adminApi.getStockAlerts().then((r: any[]) => setRows(r.filter((x) => !x.notifiedAt && x.status !== "notified"))).catch(() => setFailed(true)); };
  useEffect(read, []);
  const byBook = useMemo(() => { const m = new Map<string, any[]>(); for (const r of rows || []) { const id = String(r.bookId || ""); if (id) m.set(id, [...(m.get(id) || []), r]); } return [...m.entries()].sort((a, b) => b[1].length - a[1].length); }, [rows]);
  const book = (id: string) => books.find((b) => b.id === id), mine = arg ? (rows || []).filter((r) => r.bookId === arg) : [];
  return (
    <Screen top={<PageTop />}>
      <Big title={arg ? book(arg)?.title || "This book" : "Waiting for a book"} sub={rows ? `${many(arg ? mine.length : rows.length, "person", "people")} ${(arg ? mine.length : rows.length) === 1 ? "is" : "are"} told when it's back` : ""} />
      {failed ? <Failed what="The list" retry={read} /> : !rows ? <Waiting /> : arg ? (mine.length ? <List>{mine.map((r) => <Row key={r.id} t={r.email || "No email"} d={r.variantName || ""} end={<span className="sm">{dayWords(r.createdAt?.toDate?.()?.toISOString?.() || r.createdAt)}</span>} />)}</List> : <Clear title="Nobody is waiting" />)
        : byBook.length ? <List>{byBook.map(([id, list]) => <Row key={id} pic={<Pic c="th" src={coverOf(book(id), 160)} name={book(id)?.title || ""} />} t={book(id)?.title || "A book no longer here"} end={list.length} onClick={() => ph.go(at("waitlist", id))} />)}</List> : <Clear title="Nobody is waiting" />}
    </Screen>
  );
}
