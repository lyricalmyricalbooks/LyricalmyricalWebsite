import { useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, Sparkles } from "lucide-react";
import { Dialog, ErrorState, LoadingState } from "./riso/components";
import latest from "virtual:latest-app-update";
import type { AppUpdate } from "./appUpdates";

type UpdateLink = AppUpdate["links"][number];
const SEEN_KEY = "lm:whats-new-seen";

// Every page draws this button, so it holds only the newest note. The rest (hundreds) load when the window is asked
// for, starting as the pointer reaches the button.
let loadingNotes: Promise<AppUpdate[]> | null = null;
const loadNotes = () => (loadingNotes ||= import("./appUpdates").then((m) => m.APP_UPDATES, (e) => { loadingNotes = null; throw e; }));
// One formatter for the whole list: making one per note took longer than drawing the page.
const dateFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });

/** "2026-10-19" → "19 Oct 2026" (the reader's own date style); anything else is shown as written. */
function friendlyDate(date: string): string {
  const d = new Date(`${date}T12:00:00`);
  return isNaN(d.getTime()) ? date : dateFormat.format(d);
}

function seenId(): string {
  try { return localStorage.getItem(SEEN_KEY) || ""; } catch { return ""; }
}

function Notes({ notes, onOpen }: { notes: AppUpdate[]; onOpen: (link: UpdateLink) => void }) {
  return <>{notes.map((update, index) => (
    <article className="rp-update-entry" key={update.id}>
      <time dateTime={update.date}>{friendlyDate(update.date)}</time>
      {index === 0 && <span className="rp-update-new">Latest</span>}
      <h3>{update.title}</h3>
      <p>{update.summary}</p>
      <div className="rp-update-links">
        {update.links.map((link) => <button type="button" key={link.label} onClick={() => onOpen(link)}>{link.label} →</button>)}
      </div>
    </article>
  ))}</>;
}

/** A small sidebar button (latest title + a dot while unread); the notes open in a pop-up window. */
export function WhatsNew({ onNavigate, onHistoryOpen, appearance }: { onNavigate: (link: UpdateLink) => void; onHistoryOpen: () => void; appearance: "light" | "dark" }) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState<AppUpdate[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [unread, setUnread] = useState(() => !!latest && seenId() !== latest.id);
  const load = () => { setFailed(false); loadNotes().then(setNotes, () => setFailed(true)); };
  const early = () => { void loadNotes().catch(() => {}); };
  const show = () => {
    onHistoryOpen();
    setOpen(true);
    if (!notes) load();
    setUnread(false);
    try { if (latest) localStorage.setItem(SEEN_KEY, latest.id); } catch { /* private window: the dot just comes back */ }
  };
  return <>
    <button type="button" className="rp-whats-new" onClick={show} onPointerEnter={early} onFocus={early} aria-haspopup="dialog"
      aria-label={`What's new${unread ? " (new update)" : ""}${latest ? `: ${latest.title}` : ""}`}>
      <Sparkles size={16} aria-hidden />
      <span className="rp-whats-new-text">
        <span className="rp-whats-new-label">What's new{unread && <span className="rp-whats-new-dot" aria-hidden />}</span>
        {latest && <span className="rp-whats-new-title">{latest.title}</span>}
      </span>
      <ChevronRight size={14} aria-hidden />
    </button>
    {createPortal(<Dialog appearance={appearance} open={open} onClose={() => setOpen(false)} title="What's new" description="What changed in your admin, newest first. Each note has a shortcut to try it.">
      {/* The window is closed on nearly every page: build the list only while it is open. */}
      {open && (notes ? <Notes notes={notes} onOpen={(link) => { setOpen(false); onNavigate(link); }} />
        : failed ? <ErrorState title="The notes didn't load" onRetry={load} />
        : <LoadingState label="Opening the notes…" />)}
    </Dialog>, document.body)}
  </>;
}
