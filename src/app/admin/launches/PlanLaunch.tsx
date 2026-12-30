// The three questions a launch asks: which book ("Plan a launch"), which day ("Change the date"), and how it goes on sale.
import { useEffect, useMemo, useState } from "react";
import { isGiftCardProduct } from "../../../shared/promotions";
import { adminApi } from "../api";
import { plainError } from "../plainError";
import { Dialog, PrimaryButton, SearchField, SecondaryButton, TextField } from "../riso/components";
import { Cover } from "./launchParts";
import { launchesApi } from "./launchesApi";
import { count, dateProblem, dayWords, usualDay } from "./launchWords";

/** "I have a date" or "I don't know yet". `value` is a day, or "" for no date. */
function DayFields({ value, onChange, known, onKnown }: { value: string; onChange: (day: string) => void; known: boolean; onKnown: (known: boolean) => void }) {
  return (
    <fieldset className="ln-choices">
      <legend>When does it come out?</legend>
      <label data-on={known || undefined}><input type="radio" name="ln-when" checked={known} onChange={() => onKnown(true)} /><span><strong>I have a date</strong></span></label>
      {known && <TextField label="Date" type="date" value={value} onChange={(e) => onChange(e.target.value)} error={dateProblem(value) || (value ? undefined : "Choose a date.")} />}
      <label data-on={!known || undefined}><input type="radio" name="ln-when" checked={!known} onChange={() => onKnown(false)} /><span><strong>I don't know yet</strong><em>Your website says Coming soon. Add the date later.</em></span></label>
    </fieldset>
  );
}
const dayReady = (known: boolean, day: string) => !known || (!!day && !dateProblem(day));

type Choice = { id: string; title: string; author: string; photo: string; onSale: boolean };
const asChoice = (b: any): Choice => ({
  id: String(b.id), title: String(b.title || "No title yet"), author: String(b.subtitle || b.authorName || ""), onSale: !b.status || b.status === "published",
  photo: (Array.isArray(b.photos) ? b.photos : []).find((p: any) => p?.url && p.hidden !== true && p.type !== "video")?.url || "",
});

export function PlanLaunch({ open, onClose, onPlanned }: { open: boolean; onClose: () => void; onPlanned: (id: string) => void }) {
  const [books, setBooks] = useState<Choice[] | null>(null);
  const [q, setQ] = useState("");
  const [id, setId] = useState("");
  const [known, setKnown] = useState(true);
  const [day, setDay] = useState(usualDay);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setBooks(null); setQ(""); setId(""); setKnown(true); setDay(usualDay()); setError("");
    adminApi.getAllBooks({ includePrivate: false }).then((all: any[]) => {
      if (alive) setBooks((all || []).filter((b) => b.status !== "archived" && b.isTest !== true && b.comingSoon !== true && b.preorder !== true && !isGiftCardProduct(b)).map(asChoice).sort((a, b) => Number(a.onSale) - Number(b.onSale) || a.title.localeCompare(b.title)));
    }, (err: unknown) => { if (alive) { setBooks([]); setError(plainError(err, "Your books couldn't be loaded")); } });
    return () => { alive = false; };
  }, [open]);
  const book = books?.find((b) => b.id === id) || null;
  const shown = useMemo(() => (books || []).filter((b) => `${b.title} ${b.author}`.toLowerCase().includes(q.trim().toLowerCase())), [books, q]);
  const save = async () => {
    if (!book) return;
    setSaving(true); setError("");
    try { await launchesApi.start(book.id, book.title, known ? day : "", true); onPlanned(book.id); } catch (err) { setError(plainError(err, "That launch wasn't saved")); } finally { setSaving(false); }
  };
  return (
    <Dialog open={open} onClose={onClose} title="Plan a launch" size="lg" footer={<>
      <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
      <PrimaryButton onClick={() => { void save(); }} busy={saving} disabled={!book || !dayReady(known, day)}>Plan it</PrimaryButton>
    </>}>
      <div className="ln-plan">
        <div>
          <SearchField label="Find a book" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a book" />
          {!books ? <p className="ln-line" role="status">Loading your books…</p> : !shown.length ? <p className="ln-line">{q ? "No book by that name." : "Every book is already coming or on pre-order."} <a href="#catalog">Add a new one in Books</a></p> : (
            <ul className="ln-books" role="radiogroup" aria-label="Which book">{shown.map((b) => (
              <li key={b.id}><label data-on={b.id === id || undefined}><input type="radio" name="ln-book" checked={b.id === id} onChange={() => setId(b.id)} /><Cover book={b} /><span><strong>{b.title}</strong><em>{b.onSale ? "On sale now" : "Draft"}</em></span></label></li>
            ))}</ul>
          )}
        </div>
        <div>
          <DayFields value={day} onChange={setDay} known={known} onKnown={setKnown} />
          {book && <p className="ln-note">{book.onSale ? `${book.title} is on sale now. It comes off sale until you put it back, and its page shows a list to join.` : `${book.title} is still a draft. Its list opens to readers when you publish the book.`}</p>}
          {error && <p className="rp-error-text" role="alert">{error}</p>}
        </div>
      </div>
    </Dialog>
  );
}

export type Dated = { id: string; title: string; date: string };
export function ChangeDate({ launch, onClose, onChanged }: { launch: Dated | null; onClose: () => void; onChanged: () => void }) {
  const [known, setKnown] = useState(true);
  const [day, setDay] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (launch) { setKnown(true); setDay(launch.date || usualDay()); setError(""); } }, [launch]);
  if (!launch) return null;
  const next = known ? day : "";
  const save = async () => {
    setSaving(true); setError("");
    try { await launchesApi.start(launch.id, launch.title, next, false); onChanged(); } catch (err) { setError(plainError(err, "The date wasn't changed")); } finally { setSaving(false); }
  };
  return (
    <Dialog open onClose={onClose} title={launch.date ? "Change the date" : "Add a date"} footer={<>
      <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
      <PrimaryButton onClick={() => { void save(); }} busy={saving} disabled={!dayReady(known, day) || next === launch.date}>Save the date</PrimaryButton>
    </>}>
      <DayFields value={day} onChange={setDay} known={known} onKnown={setKnown} />
      <p className="ln-note">Your website shows the new date straight away. Readers on the list aren't emailed about it, and nothing goes on sale by itself.</p>
      {error && <p className="rp-error-text" role="alert">{error}</p>}
    </Dialog>
  );
}

/** "Put it on sale": now, or as pre-orders while the copies are still on their way. */
export function GoOnSale({ launch, waiting, mailOn, onClose, onDone }: { launch: { id: string; title: string; date: string; copies: number | null } | null; waiting: number; mailOn: boolean; onClose: () => void; onDone: (preorder: boolean) => void }) {
  const [preorder, setPreorder] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (launch) { setPreorder(launch.copies === 0); setError(""); } }, [launch]);
  if (!launch) return null;
  const none = launch.copies === 0, canPreorder = !!launch.date && !dateProblem(launch.date);
  const go = async () => {
    setSaving(true); setError("");
    try { await launchesApi.release(launch.id, launch.title, preorder); onDone(preorder); } catch (err) { setError(plainError(err, preorder ? "Pre-orders didn't open" : "It wasn't put on sale")); } finally { setSaving(false); }
  };
  return (
    <Dialog open onClose={onClose} title={`Put ${launch.title} on sale?`} footer={<>
      <SecondaryButton onClick={onClose}>Not yet</SecondaryButton>
      <PrimaryButton onClick={() => { void go(); }} busy={saving} disabled={preorder ? !canPreorder : none}>{preorder ? "Open pre-orders" : "Put it on sale"}</PrimaryButton>
    </>}>
      <fieldset className="ln-choices">
        <legend className="sr-only">How it goes on sale</legend>
        <label data-on={!preorder || undefined} data-off={none || undefined}><input type="radio" name="ln-sale" checked={!preorder} disabled={none} onChange={() => setPreorder(false)} /><span><strong>Sell it now</strong><em>{none ? "There are no copies in stock. Type how many you have in Inventory first." : launch.copies === null ? "Orders are ready to ship." : `${count(launch.copies)} ${launch.copies === 1 ? "copy is" : "copies are"} ready to ship.`}</em></span></label>
        <label data-on={preorder || undefined} data-off={!canPreorder || undefined}><input type="radio" name="ln-sale" checked={preorder} disabled={!canPreorder && !none} onChange={() => setPreorder(true)} /><span><strong>Take pre-orders</strong><em>{canPreorder ? `Readers pay now, and the book page says it ships on ${dayWords(launch.date)}.` : "This needs a date that is still to come. Change the date first."}</em></span></label>
      </fieldset>
      <p className="ln-note">{!waiting ? "Nobody is on the list, so no email is sent." : mailOn ? `The ${waiting === 1 ? "one reader" : `${count(waiting)} readers`} still waiting ${waiting === 1 ? "gets" : "get"} the “Out now” email as soon as you press this.` : "The “Out now” email is switched off, so nobody on the list is told."}</p>
      {error && <p className="rp-error-text" role="alert">{error}</p>}
    </Dialog>
  );
}
