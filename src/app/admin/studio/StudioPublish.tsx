// Publish on the new screen (from Colophon's designer, 31 December 2026): what shoppers see now beside what they will see,
// anything the changes make worse, and the changes in a few words. Every change, one by one with a way back, is a fold below.
// The pictures are the shop's own page, drawn by pageCamera.ts. The old screen keeps its own window (StudioEditor.tsx).
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Dialog, PrimaryButton, SecondaryButton } from "../riso/components";
import type { DiffItem } from "./designDiff";
import type { Snap } from "./pageCamera";
import { PagePicture } from "./PagePicture";
import type { NewProblem } from "./publishCheck";
import { changeChips, whereChanged } from "./publishWords";

type Side = "live" | "draft";

export function StudioPublish({ items, live, picture, warning, check, onFix, onUndo, busy, name, onName, onSchedule, onPublish, onClose }: {
  items: DiffItem[];
  picture: (side: Side, wanted: () => boolean) => Promise<Snap | null>;
  /** The live website couldn't be read again just now. */
  warning?: string | null;
  /** Looks at the pages the changes touch, on a computer and a phone, and says what is new (publishCheck.ts). */
  check: (wanted: () => boolean) => Promise<NewProblem[]>;
  onFix: (problem: NewProblem) => void;
  /** Puts one change back as shoppers see it now. */
  onUndo: (item: DiffItem) => void;
  busy: boolean;
  /** What shoppers have now. It can change while the window is open (a planned look that began): the pictures and the check follow. */
  live: unknown;
  /** What this version is called in Version history. */
  name: string; onName: (name: string) => void;
  onSchedule: () => void; onPublish: () => void; onClose: () => void;
}) {
  const [shot, setShot] = useState<Partial<Record<Side, Snap | null>>>({});
  const [found, setFound] = useState<NewProblem[] | "looking" | "failed">("looking");
  const [undone, setUndone] = useState(0);
  const nothing = items.length === 0;
  // The Undo that was pressed goes away with its row: the keyboard stays in the window.
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { if (undone && !body.current?.contains(document.activeElement)) body.current?.focus({ preventScroll: true }); }, [undone, items.length]);
  useEffect(() => {
    if (nothing) return;
    let open = true;
    const run = async () => {
      const wanted = () => open;
      for (const side of ["draft", "live"] as const) {
        const snap = await picture(side, wanted);
        if (open) setShot(s => ({ ...s, [side]: snap }));
      }
      // After the two pictures: the page that takes them draws one thing at a time.
      try { const list = await check(wanted); if (open) setFound(list); } catch { if (open) setFound("failed"); }
    };
    setFound("looking");
    void run();
    return () => { open = false; };
  }, [undone, live]); // eslint-disable-line react-hooks/exhaustive-deps
  const frame = (side: Side) => <div className="studio-publish-shot" data-publish-shot={side} data-waiting={shot[side] === undefined || undefined}>
    {shot[side] ? <PagePicture snap={shot[side]} /> : shot[side] === null ? <p>This page couldn’t be pictured just now.</p> : <span className="rp-sr-only">Drawing the page</span>}
  </div>;
  return (
    <Dialog open onClose={onClose} size="lg" title={nothing ? "Nothing to publish yet" : "Ready to show this to shoppers?"} description={whereChanged(items)}
      footer={nothing ? undefined : <>
        <SecondaryButton onClick={onSchedule}>Choose a time</SecondaryButton>
        <PrimaryButton disabled={busy} onClick={onPublish}>Publish now</PrimaryButton>
      </>}>
      <div ref={body} tabIndex={-1} className="studio-publish" data-publish-review data-publish-empty={nothing || undefined}>
        {!nothing && <>
          <div className="studio-publish-sides">
            <figure><figcaption>Shoppers see now</figcaption>{frame("live")}</figure>
            <figure><figcaption>After you publish</figcaption>{frame("draft")}</figure>
          </div>
          {/* Never in the way of Publish: it says what it sees, and the owner decides. */}
          <div className="studio-publish-check" role="status" data-publish-check={Array.isArray(found) ? found.length : found}>
            {found === "looking" ? <p>Checking the pages you changed, on a computer and a phone…</p>
              : found === "failed" ? <p>These pages couldn’t be checked just now. You can still publish.</p>
              : !found.length ? <p><Check size={16} aria-hidden="true" />Your changes are easy to read and don’t slow your website down.</p>
              : <><p><strong>{found.length === 1 ? "One thing to look at" : `${found.length} things to look at`}</strong></p>
                <ul>{found.slice(0, 4).map(p => <li key={p.finding.id}><span>{p.text}</span><SecondaryButton size="sm" onClick={() => onFix(p)}>Show me</SecondaryButton></li>)}</ul>
                {found.length > 4 && <p>And {found.length - 4} more. Fix these first, then press Publish again.</p>}</>}
          </div>
          <ul className="studio-publish-changes" aria-label="What changes" data-publish-count={items.length}>{changeChips(items).map(text => <li key={text}>{text}</li>)}</ul>
          {warning && <p className="studio-dialog-warn" role="status" data-publish-live-check-failed>{warning}</p>}
          <details className="studio-publish-all">
            <summary>Every change, and a name for this version</summary>
            <ul className="studio-publish-diff-list">{items.map((item, i) => <li key={`${item.area}${item.label}${i}`} className="studio-publish-diff-row">
              <span>{item.label}<small>{item.area}</small></span>
              <SecondaryButton size="sm" aria-label={`Undo ${item.label}`} onClick={() => { onUndo(item); setShot(s => ({ live: s.live })); setUndone(n => n + 1); }}>Undo</SecondaryButton>
            </li>)}</ul>
            <label className="studio-release-label"><span>Name, for you</span><input type="text" data-studio-release-label value={name} onChange={e => onName(e.target.value)} placeholder="Spring look" /></label>
          </details>
        </>}
      </div>
    </Dialog>
  );
}
