import { useEffect, useId, useRef, useState } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { useFocusTrap } from "../../lib/useFocusTrap";
import { draftReply, useAssistant } from "./assistantStore";
import { Chat } from "./AssistantChat";
import { Face } from "./AssistantParts";

/** With a customer's message open beside it: a draft to put in that message's own reply box. Only the owner sends it. */
function ReplyHelp({ onUsed }: { onUsed: () => void }) {
  const { message, reply } = useAssistant();
  const [note, setNote] = useState("");
  const noteId = useId();
  if (!message) return null;
  const { text, writing, problem } = reply;
  return (
    <section className="as-reply" aria-label={`Reply to ${message.name}`} aria-busy={writing}>
      <h3>{text ? `Draft for ${message.name}` : `Reply to ${message.name}?`}</h3>
      {text && <p className="as-reply-draft" tabIndex={0}>{text}</p>}
      <form onSubmit={(e) => { e.preventDefault(); void draftReply(note); }}>
        <label htmlFor={noteId}>What should it say? <span>Optional</span></label>
        <input id={noteId} value={note} maxLength={500} disabled={writing} placeholder="Yes, I can hold one until Friday" onChange={(e) => setNote(e.target.value)} />
        {problem && <p className="as-problem" role="alert">{problem}</p>}
        <div className="as-answer">
          {text && <button type="button" className="as-btn as-btn-ink" disabled={writing} onClick={() => { message.use(text); onUsed(); }}>Put it in the reply box</button>}
          <button type="submit" className={text ? "as-btn" : "as-btn as-btn-ink"} disabled={writing}>{writing ? "Writing…" : text ? "Write it again" : "Draft a reply"}</button>
        </div>
      </form>
      <p className="as-small">{text ? "Check it and fill any [gaps]. It isn't sent until you press Send reply." : "The name, email and phone number stay here. Only the message's words go to the AI."}</p>
    </section>
  );
}

/** The same chat beside any page: docked on a wide screen, over the page on a smaller one. */
export function AssistantPanel({ onClose, onFullPage, onOpenTab }: { onClose: () => void; onFullPage: () => void; onOpenTab: (tab: string) => void }) {
  const ref = useRef<HTMLElement>(null);
  const { status, message } = useAssistant();
  const over = window.matchMedia?.("(max-width: 1279px)").matches ?? false;
  useFocusTrap(ref, over, onClose);
  // Docked: Escape closes it only from inside, so the page keeps its own Escape.
  useEffect(() => {
    const node = ref.current;
    if (over || !node) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { onClose(); document.getElementById("as-open")?.focus(); } };
    node.addEventListener("keydown", onKey);
    return () => node.removeEventListener("keydown", onKey);
  }, [over, onClose]);
  if (!status?.on) return null;
  return (
    <aside ref={ref} className="as as-panel" aria-label="Assistant" {...(over ? { role: "dialog", "aria-modal": true } : {})}>
      <div className="as-panel-card">
        <div className="as-panel-head">
          <Face size={40} />
          <h2>Assistant</h2>
          <button type="button" className="as-round" aria-label="Open the full page" title="Open the full page" onClick={onFullPage}><ArrowUpRight size={18} aria-hidden /></button>
          <button type="button" className="as-round" aria-label="Close" title="Close" onClick={onClose}><X size={18} aria-hidden /></button>
        </div>
        <ReplyHelp key={message?.id} onUsed={() => { if (over) onClose(); }} />
        <Chat compact autoFocus={!message} onOpenTab={(tab) => { if (over) onClose(); onOpenTab(tab); }} />
      </div>
    </aside>
  );
}
