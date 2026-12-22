import { useEffect, useRef } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { useFocusTrap } from "../../lib/useFocusTrap";
import { useAssistant } from "./assistantStore";
import { Chat, Face } from "./AssistantParts";

/** The same chat beside any page: docked on a wide screen, over the page on a smaller one. */
export function AssistantPanel({ onClose, onFullPage }: { onClose: () => void; onFullPage: () => void }) {
  const ref = useRef<HTMLElement>(null);
  const { status } = useAssistant();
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
        <Chat compact autoFocus />
      </div>
    </aside>
  );
}
