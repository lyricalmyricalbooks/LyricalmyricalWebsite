import "../look/assistant.css";
import { MessageSquare } from "lucide-react";

/** The round button in the top bar. */
export function AssistantButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  return (
    <span className="as">
      <button type="button" id="as-open" className="as-round as-open" data-open={open || undefined} aria-expanded={open} aria-label={open ? "Close the Assistant" : "Ask the Assistant"} title={open ? "Close the Assistant" : "Ask the Assistant"} onClick={onClick}>
        <MessageSquare size={18} aria-hidden />
      </button>
    </span>
  );
}
