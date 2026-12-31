// "Your own colour" of words picked on the page: the designer's one colour picker, right beside the words. Opened from the bar
// above them (textBridge.ts); every pick shows on the page at once and is one step to undo.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { ColourPicker } from "./StudioColour";

/** Where the words are on the screen. */
export type WordsAt = { left: number; top: number; right: number; bottom: number };
/** Under the words, else over them, else beside them: the words being coloured stay in sight. Always wholly on the screen. */
export function placeByWords(at: WordsAt, size: { width: number; height: number }, screen: { width: number; height: number }) {
  const GAP = 12, EDGE = 8, fit = (n: number, room: number) => Math.max(EDGE, Math.min(n, room - EDGE));
  const left = fit(at.left, screen.width - size.width), below = at.bottom + GAP, above = at.top - GAP - size.height;
  if (below + size.height + EDGE <= screen.height) return { left, top: Math.max(EDGE, below) };
  if (above >= EDGE) return { left, top: above };
  const right = at.right + GAP, top = fit(at.top, screen.height - size.height);
  return right + size.width + EDGE <= screen.width ? { left: right, top } : { left: fit(at.left - GAP - size.width, screen.width - size.width), top };
}

export function StudioWordColour({ at, label, value, onPick, onUsual, onClose }: {
  at: WordsAt; label: string; value: string; onPick: (colour: string) => void; /** Back to the colour the words came with. */ onUsual?: () => void; onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const size = box.current?.getBoundingClientRect();
    if (size) setPlace(placeByWords(at, size, { width: window.innerWidth, height: window.innerHeight }));
  }, [at]);
  const placed = !!place;
  useEffect(() => { if (placed) box.current?.querySelector<HTMLElement>("[role=slider]")?.focus({ preventScroll: true }); }, [placed]);
  useEffect(() => {
    // Before the designer's own Escape, which would close the panel behind it.
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); } };
    window.addEventListener("resize", onClose); window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("resize", onClose); window.removeEventListener("keydown", key, true); };
  }, [onClose]);
  return <div className="studio-page-menu-back" onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div ref={box} role="dialog" aria-label={`Colour of ${label}`} className="studio-page-menu studio-word-colour" data-studio-word-colour style={place || { left: at.left, top: at.bottom, visibility: "hidden" }}>
      <div className="studio-word-colour-head">
        <p className="studio-page-menu-title">Colour of these words</p>
        <button type="button" className="studio-iconbtn inline-flex items-center justify-center w-9 h-9 min-w-[36px] min-h-[36px] rounded-full" aria-label="Close" onClick={onClose}><X size={16} aria-hidden="true" /></button>
      </div>
      <ColourPicker label="Words" value={value} onChange={onPick} />
      {onUsual && <button type="button" className="studio-text-button" onClick={onUsual}>Back to the usual colour</button>}
    </div>
  </div>;
}
