/**
 * Setting labels for people, not developers. Many labels carry a note in brackets
 * ("Wordmark size (0 = automatic)"); the panel shows the name on its own and the note as a quiet hint
 * under it. Search and screen readers keep the whole label.
 */
export type FieldLabel = { title: string; hint: string };

const DEVICE_WORD = /^(desktop|computer|tablet|phone|phones|mobile)\s*(\(|$)/i;

/** "Name (note)" → { title: "Name", hint: "Note" }. Labels without a closing note come back whole. */
export function splitFieldLabel(label: string): FieldLabel {
  const text = String(label ?? "").trim();
  if (!text.endsWith(")")) return { title: text, hint: "" };
  // The bracket that closes at the end may hold brackets of its own: walk back to its partner.
  let depth = 0;
  for (let i = text.length - 1; i >= 0; i--) {
    if (text[i] === ")") depth++;
    else if (text[i] === "(" && --depth === 0) {
      const title = text.slice(0, i).trim();
      const note = text.slice(i + 1, -1).trim();
      // A bracket that is the whole label, or a tiny unit like "(px)", stays where it is.
      if (!title || note.length < 3) return { title: text, hint: "" };
      return { title, hint: note.charAt(0).toUpperCase() + note.slice(1) };
    }
  }
  return { title: text, hint: "" };
}

/**
 * Inside a part's own panel the part is already named, so "Newsletter button · Background" reads
 * "Background". A trailing screen size is not a part name: "Card title size · desktop" stays whole.
 */
export function partFieldLabel(label: string): string {
  const parts = String(label ?? "").split(" · ");
  if (parts.length < 2) return label;
  const last = parts[parts.length - 1];
  if (DEVICE_WORD.test(last)) return label;
  return last || label;
}
