import { useId, useRef, useState } from "react";
import { FileSpreadsheet, MessageSquareText, X } from "lucide-react";
import { givenLine, partOf, readPaste, isLongPaste, type Given } from "../../../shared/reading";
import { readGivenFile, UnreadableFile } from "./givenFile";

/** What the owner has given the Assistant to read, standing beside the box until it is sent. */
export function useGiven() {
  const [held, setHeld] = useState<{ given: Given; at: number } | null>(null);
  const [problem, setProblem] = useState("");
  const newest = useRef(0);
  const take = (given: Given | null) => { newest.current += 1; setHeld(given && { given, at: 0 }); setProblem(""); };
  const part = held && partOf(held.given, held.at);
  return {
    given: held?.given || null, part, problem, clear: () => take(null),
    file: async (file: File | undefined) => {
      if (!file) return;
      const mine = ++newest.current;
      try { const given = await readGivenFile(file); if (mine === newest.current) take(given); }
      catch (err) { if (mine === newest.current) { setHeld(null); setProblem(err instanceof UnreadableFile ? err.message : "That file couldn't be opened."); } }
    },
    /** True when the paste was long enough to stand beside the box instead of filling it. */
    paste: (words: string) => { if (!isLongPaste(words)) return false; const given = readPaste(words); if (!given.lines.length) return false; take(given); return true; },
    /** After sending: a long list comes back with its next rows. */
    sent: () => { if (held && part?.more) setHeld({ ...held, at: part.to }); else take(null); },
  };
}
export type HeldGiven = ReturnType<typeof useGiven>;

export function GivenChip({ held }: { held: HeldGiven }) {
  const [open, setOpen] = useState(false);
  const previewId = useId();
  if (held.problem) return <p className="as-given as-given-bad" role="alert"><span>{held.problem}</span><button type="button" className="as-round" aria-label="Close" onClick={held.clear}><X size={16} aria-hidden /></button></p>;
  if (!held.given || !held.part) return null;
  const Icon = held.given.kind === "sheet" ? FileSpreadsheet : MessageSquareText;
  return (
    <div className="as-given-wrap">
      {open && (
        <div id={previewId} className="as-given-text" role="region" tabIndex={0} aria-label="What the Assistant will read">
          {held.given.kind === "sheet"
            ? <table><tbody>{held.part.text.split("\n").map((row, i) => <tr key={i} className={i === 0 && held.given!.head ? "as-given-head" : undefined}>{row.split("\t").map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody></table>
            : held.part.text}
        </div>
      )}
      <div className="as-given" role="group" aria-label={`Given to the Assistant: ${held.given.name}`}>
        <span className="as-given-icon"><Icon size={18} aria-hidden /></span>
        <span className="as-given-words"><strong>{held.given.name}</strong><small>{givenLine(held.given, held.part)}</small></span>
        <button type="button" className="as-given-see" aria-expanded={open} aria-controls={open ? previewId : undefined} onClick={() => setOpen(!open)}>{open ? "Hide" : "See it"}</button>
        <button type="button" className="as-round" aria-label={`Take ${held.given.name} away`} onClick={() => { setOpen(false); held.clear(); }}><X size={16} aria-hidden /></button>
      </div>
    </div>
  );
}
/** Above the owner's own words in the chat. */
export function GivenSent({ given }: { given: { name: string; text: string } }) {
  return <span className="as-given-sent">{given.text.includes("\t") ? <FileSpreadsheet size={16} aria-hidden /> : <MessageSquareText size={16} aria-hidden />}<span className="as-sr">With </span>{given.name}</span>;
}
