// What the parts of a book share on the phone: the book as it was when the part opened, the changes typed since, and fields
// that read and write a book's own values. The rules are the book editor's (bookEditorState.ts, bookSave.ts).
import { useState } from "react";
import { splitWeight, joinWeight } from "../bookEditorState";
import { Chips, Fields, usePh, Form, type Field, type Values } from "./kit";
import { applyFormat, linkMarkup, safeHref, type FormatAction } from "../../features/site/descriptionLinks";
import { normalizeLinkInput } from "../BookEditorFields";

export type Put = (patch: Record<string, any> | ((book: any) => any)) => void;
export type PartProps = {
  /** The book with the changes so far. */ f: any; /** As it was when this part opened. */ was: any; id: string; put: Put;
  /** Every book, for sets and companions. */ books: any[]; rates: any;
  /** The inventory app counts this book's copies, or this edition's. */ counted: (edition: string | null) => "" | "linked" | "unknown";
  /** Something is going up: saving waits for it. */ wait: (words: string) => void;
  /** The whole editor, on one of its tabs. Only when nothing here is unsaved. */ whole: (tab?: string) => void;
};

const isNum = (x: Field) => x.kind === "number" || x.kind === "money";
/** Digits and one dot, whatever the keyboard gave. */
export const digits = (s: string, whole = false) => { const t = s.replace(/,/g, ".").replace(whole ? /\D/g : /[^\d.]/g, ""), at = t.indexOf("."); return at < 0 ? t : t.slice(0, at + 1) + t.slice(at + 1).replace(/\./g, ""); };

/** Fields named after the book's own: text stays text, a number is saved as a number, a switch as on or off. */
export function PartFields({ f, put, fields, wrong }: { f: any; put: Put; fields: Array<Field | false | null | undefined>; wrong?: Record<string, string | undefined> }) {
  const [typed, setTyped] = useState<Values>({});
  const list = fields.filter((x): x is Field => !!x), one = (x: Field) => {
    if (x.kind === "switch") return f[x.id] ? "1" : "";
    if (!isNum(x)) return String(f[x.id] ?? "");
    const n = Number(f[x.id]) || 0, t = typed[x.id];
    return t !== undefined && (Number(t) || 0) === n ? t : n ? (x.kind === "money" && !Number.isInteger(n) ? n.toFixed(2) : String(n)) : "";
  };
  const set = (k: string, v: string) => {
    const x = list.find((i) => i.id === k)!;
    if (x.kind === "switch") put({ [k]: v === "1" });
    else if (isNum(x)) { const t = digits(v, x.kind === "number"); setTyped((s) => ({ ...s, [k]: t })); put({ [k]: Number(t) || 0 }); }
    else put({ [k]: v });
  };
  return <Fields fields={list} v={Object.fromEntries(list.map((x) => [x.id, one(x)]))} set={set} wrong={wrong} />;
}

const SHAPES: Array<[FormatAction | "link", string]> = [["bold", "Bold"], ["italic", "Italic"], ["heading", "Heading"], ["bullets", "List"], ["quote", "Quote"], ["link", "Link"]];
/** Long words with the same marks the editor puts in: pick some words, press a shape. */
export function WordsBox({ label, hint, value, rows, onChange }: { label: string; hint?: string; value: string; rows: number; onChange: (v: string) => void }) {
  const ph = usePh(), id = `words-${label.replace(/\W+/g, "-").toLowerCase()}`;
  const area = () => document.getElementById(id) as HTMLTextAreaElement | null;
  const press = (what: FormatAction | "link") => {
    const a = area(), from = a ? a.selectionStart : value.length, to = a ? a.selectionEnd : value.length;
    if (what !== "link") { const next = applyFormat(value, from, to, what); onChange(next.text); window.requestAnimationFrame(() => { a?.focus({ preventScroll: true }); a?.setSelectionRange(next.start, next.end); }); return; }
    ph.openSheet({ title: "Add a link", node: <Form button="Add it" fields={[{ id: "text", label: "Words to press", hint: "Empty shows the address itself." }, { id: "url", label: "Where it goes", placeholder: "https://", required: true }]} start={{ text: value.slice(from, to).trim() }}
      save={(v) => { const href = safeHref(normalizeLinkInput(v.url)); if (!href) return "That isn't a full web address."; const before = value.slice(0, from), gap = before && !/\s$/.test(before) ? " " : ""; onChange(before + gap + linkMarkup(v.text.trim(), href) + value.slice(to)); ph.closeSheet(); }} /> });
  };
  return (
    <div className="fld words">
      <label htmlFor={id}><span>{label}</span></label>
      <textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
      <Chips label={`Shape ${label.toLowerCase()}`} items={SHAPES} onChange={press} />
      {hint && <small>{hint}</small>}
    </div>
  );
}

/** A row that opens the phone's own photos or files. */
export const FileRow = ({ t, d, accept, multiple, onFiles }: { t: string; d?: string; accept: string; multiple?: boolean; onFiles: (f: FileList | null) => void }) => (
  <label className="row lo wr filerow"><span className="m"><span className="t">{t}</span>{d && <span className="d">{d}</span>}</span><input type="file" accept={accept} multiple={multiple} aria-label={t} onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} /></label>
);
/** A weight, in grams or kilos: the two postage can read. */
export const WeightRow = ({ value, onChange, label = "Weight" }: { value: string; onChange: (w: string) => void; label?: string }) => {
  const w = splitWeight(value), [unit, setUnit] = useState(w.unit), [typed, setTyped] = useState(w.amount), shown = Number(typed) === Number(w.amount) ? typed : w.amount, now = w.amount ? w.unit : unit;
  return <Fields v={{ n: shown, u: now }} set={(k, x) => { if (k === "u") { setUnit(x as "g" | "kg"); onChange(joinWeight(w.amount, x as "g" | "kg")); } else { const t = x.replace(",", ".").replace(/[^\d.]/g, ""); setTyped(t); onChange(joinWeight(t, now)); } }}
    fields={[{ id: "n", label, kind: "money", hint: w.unreadable ? `Saved as “${w.unreadable}”, which postage can't read.` : undefined }, { id: "u", label: "In", kind: "pick", options: [["g", "Grams"], ["kg", "Kilos"]] }]} />;
};
