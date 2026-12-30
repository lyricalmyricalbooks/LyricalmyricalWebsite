// Small pieces the launch pages share: the cover, the bars, and downloading a list.
import { useContext, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import toast from "react-hot-toast";
import { plainError } from "../plainError";
import { PageAlertsSlot, PageHeader } from "../riso/components";
import { BlankCover } from "../riso/drawn";
import { fileName, listCsv } from "./launchWords";
import { launchesApi, type LaunchPerson } from "./launchesApi";

export function Cover({ book, big }: { book: { title: string; author?: string; photo: string }; big?: boolean }) {
  return <span className="ln-cover" data-big={big || undefined} aria-hidden="true">{book.photo ? <img src={book.photo} alt="" loading="lazy" /> : big ? <BlankCover title={book.title} author={book.author} /> : <i>{book.title.trim().charAt(0).toUpperCase() || "?"}</i>}</span>;
}

export type Bar = { value: number; on: boolean; tip: string; end: string };
/** A few bars with a word under the first and the last. Every bar says its number when pointed at, and to screen readers. */
export function BarRow({ label, bars, top, tint }: { label: string; bars: Bar[]; top?: string; tint: "lilac" | "mint" }) {
  const max = Math.max(1, ...bars.map((b) => b.value)), ends = bars.map((b) => b.end).filter(Boolean);
  return (
    <figure className="ln-bars" data-tint={tint}>
      <figcaption className="sr-only">{label}. {bars.map((b) => b.tip).join(". ")}.</figcaption>
      {top && <b aria-hidden="true">{top}</b>}
      <div aria-hidden="true">{bars.map((b, i) => <span key={i} title={b.tip}><i style={{ height: b.value ? `${Math.max(5, (b.value / max) * 100)}%` : undefined }} data-on={b.on || undefined} data-none={!b.value || undefined} /></span>)}</div>
      <p aria-hidden="true">{ends.map((e) => <span key={e}>{e}</span>)}</p>
    </figure>
  );
}

/** The title row of each launch page, with the shop's alerts under it as on every other page. */
export function LaunchHead({ title, line, onBack, children }: { title: string; line: string; onBack?: () => void; children?: ReactNode }) {
  const alerts = useContext(PageAlertsSlot);
  return <>
    <PageHeader title={title} description={line} actions={children}
      breadcrumbs={onBack && <button type="button" className="ln-back" onClick={onBack}><ArrowLeft size={16} aria-hidden />Launches</button>} />
    {alerts}
  </>;
}

export function saveList(title: string, people: LaunchPerson[]) {
  if (!people.length) { toast("Nobody has joined this list yet."); return; }
  const url = URL.createObjectURL(new Blob([`\ufeff${listCsv(people)}`], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = fileName(title); a.click();
  URL.revokeObjectURL(url);
}
export async function downloadList(id: string, title: string) {
  try { saveList(title, (await launchesApi.one(id)).people); } catch (err) { toast.error(plainError(err, "The list couldn't be downloaded")); }
}
