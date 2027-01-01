// Choosing things in a sheet: several books, categories or tags at once, or one.
import { useState, type ReactNode } from "react";
import { Btn, FindBox, InSheet, List, Pick, Row, usePh, type PhoneApp } from "./kit";

export type Choice = { id: string; t: string; d?: string; pic?: ReactNode; words?: string };
const hit = (c: Choice, q: string) => !q || `${c.t} ${c.d || ""} ${c.words || ""}`.toLowerCase().includes(q);

function Many({ items, start, onDone, empty }: { items: Choice[]; start: string[]; onDone: (ids: string[]) => void; empty: string }) {
  const ph = usePh();
  const [on, setOn] = useState(new Set(start)), [q, setQ] = useState("");
  const list = items.filter((c) => hit(c, q.trim().toLowerCase())).slice(0, 200);
  return (
    <InSheet foot={<Btn k full onClick={() => ph.closeSheet(() => onDone([...on]))}>{on.size ? `Use these ${on.size}` : "Use none"}</Btn>}>
      {items.length > 8 && <FindBox label="Find one" value={q} onChange={setQ} />}
      {list.map((c) => <Pick key={c.id} on={on.has(c.id)} t={c.t} d={c.d} onClick={() => setOn((s) => { const n = new Set(s); if (n.has(c.id)) n.delete(c.id); else n.add(c.id); return n; })} />)}
      {!list.length && <p className="quiet">{items.length ? "Nothing has that in it." : empty}</p>}
    </InSheet>
  );
}
export const pickMany = (ph: PhoneApp, o: { title: string; items: Choice[]; start: string[]; onDone: (ids: string[]) => void; empty?: string }) =>
  ph.openSheet({ title: o.title, node: <Many items={o.items} start={o.start} onDone={o.onDone} empty={o.empty || "There is nothing to choose yet."} /> });

function One({ items, onDone, empty }: { items: Choice[]; onDone: (id: string) => void; empty: string }) {
  const ph = usePh(), [q, setQ] = useState("");
  const list = items.filter((c) => hit(c, q.trim().toLowerCase())).slice(0, 200);
  return (
    <InSheet>
      {items.length > 8 && <FindBox label="Find one" value={q} onChange={setQ} />}
      {list.length ? <List>{list.map((c) => <Row key={c.id} pic={c.pic} t={c.t} d={c.d} next={false} onClick={() => ph.closeSheet(() => onDone(c.id))} />)}</List> : <p className="quiet">{items.length ? "Nothing has that in it." : empty}</p>}
    </InSheet>
  );
}
export const pickOne = (ph: PhoneApp, o: { title: string; items: Choice[]; onDone: (id: string) => void; empty?: string }) =>
  ph.openSheet({ title: o.title, node: <One items={o.items} onDone={o.onDone} empty={o.empty || "There is nothing to choose yet."} /> });
