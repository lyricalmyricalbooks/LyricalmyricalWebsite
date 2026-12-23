// Small drawings made from the owner's own settings: the parcel label, the shop's card, the envelope an email arrives
// in, a sketch of a page in the shop's colours, and the tiles for services and payment methods. Drawing only: nothing
// here reads or saves data, and each one is hidden from screen readers where the fields beside it say the same words.
// Styles: riso/colophon-rooms.css; the parcel and the voided label: riso/colophon-post.css.
import type { ReactNode } from "react";
import type { Tint } from "./bento";
import { MarkChip, type Mark } from "./bento";

/** The "from" corner of a parcel label, as the carrier prints it. */
export function ParcelLabel({ name, lines, phone }: { name: string; lines: string[]; phone?: string }) {
  const shown = lines.filter((l) => l.trim());
  return (
    <div className="dr-label" aria-hidden="true">
      <span className="dr-label-from">From</span>
      <p><strong>{name || "Your shop"}</strong>{shown.length ? shown.map((l) => <span key={l}>{l}</span>) : <span>No address yet</span>}{phone && <span>{phone}</span>}</p>
      <i className="dr-bars" />
    </div>
  );
}

/** The shop as search results show it: name, address, blurb. */
export function SearchCard({ name, address, blurb }: { name: string; address: string; blurb: string }) {
  return (
    <div className="dr-search" aria-hidden="true">
      <span className="dr-search-top"><b>{(name || "L").slice(0, 1).toUpperCase()}</b><span>{name || "Your shop"}<small>{address}</small></span></span>
      <strong>{name || "Your shop"}</strong>
      <p>{blurb || "Your description shows here."}</p>
    </div>
  );
}

/** The envelope a shopper sees in their inbox. */
export function Envelope({ from, replyTo }: { from: string; replyTo: string }) {
  return (
    <div className="dr-mail" aria-hidden="true">
      <span className="dr-mail-who">{(from || "L").slice(0, 1).toUpperCase()}</span>
      <span className="dr-mail-words"><strong>{from}</strong><span>Your order is confirmed</span><small>Replies go to {replyTo}</small></span>
      <i />
    </div>
  );
}

/** A page sketched in the shop's own colours. `kind` picks the arrangement, so a long list doesn't repeat one picture. */
export function PageSketch({ kind, page, text, accent }: { kind: number; page: string; text: string; accent: string }) {
  const bar = (x: number, y: number, w: number, h: number, on = false, o = 1) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx={1.5} fill={on ? accent : text} opacity={o} />;
  const shapes = [
    [bar(12, 20, 136, 34, true, 0.9), bar(12, 62, 40, 26, false, 0.28), bar(60, 62, 40, 26, false, 0.28), bar(108, 62, 40, 26, false, 0.28)],
    [bar(12, 20, 58, 68, true, 0.9), bar(80, 22, 60, 8, false, 0.9), bar(80, 38, 44, 4, false, 0.4), bar(80, 47, 58, 4, false, 0.4), bar(80, 72, 40, 12, false, 0.9)],
    [bar(12, 22, 84, 9, false, 0.9), bar(12, 42, 136, 4, false, 0.4), bar(12, 52, 136, 4, false, 0.4), bar(12, 62, 120, 4, false, 0.4), bar(12, 76, 36, 11, true, 0.9)],
    [bar(12, 20, 64, 30, true, 0.9), bar(84, 20, 64, 30, false, 0.3), bar(12, 58, 64, 30, false, 0.3), bar(84, 58, 64, 30, true, 0.6)],
  ];
  return (
    <svg className="dr-page" viewBox="0 0 160 96" aria-hidden="true">
      <rect width="160" height="96" fill={page} />
      {bar(12, 8, 26, 4, false, 0.9)}{bar(118, 8, 12, 3, false, 0.45)}{bar(136, 8, 12, 3, false, 0.45)}
      {shapes[kind % shapes.length]}
    </svg>
  );
}

/** One thing that is on, off or in trouble, as a tile: icon, name, a few words. */
export function StateTile({ mark, name, words, tint, children }: { mark: Mark; name: ReactNode; words: ReactNode; tint?: Tint; children?: ReactNode }) {
  return (
    <div className="dr-tile" data-tint={tint}>
      <MarkChip mark={mark} />
      <span className="dr-tile-words"><strong>{name}</strong><span>{words}</span></span>
      {children}
    </div>
  );
}

/** A book with no photo yet: a plain cloth cover carrying the title being typed. */
export function BlankCover({ title, author }: { title?: string; author?: string }) {
  return (
    <span className="dr-cover">
      <strong>{title?.trim() || "No cover yet"}</strong>
      <small>{title?.trim() ? author?.trim() || "No cover yet" : "Add photos in Media"}</small>
    </span>
  );
}

/** The faint line a chart shows while there is nothing to draw. */
export function GhostLine() {
  return (
    <svg className="dr-ghostline" viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 128 C60 120 80 70 130 78 S210 132 260 104 330 30 385 46 450 112 500 88 560 40 600 34 V160 H0 Z" className="dr-ghostline-fill" />
      <path d="M0 128 C60 120 80 70 130 78 S210 132 260 104 330 30 385 46 450 112 500 88 560 40 600 34" />
    </svg>
  );
}

/** One entry of a list inside a card: a picture, what it is, and what can be done about it. */
export function RowItem({ lead, title, note, actions, children }: { lead: ReactNode; title: ReactNode; note?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <li className="dr-row">
      {lead}
      <span className="dr-row-words"><strong>{title}</strong>{note && <span>{note}</span>}</span>
      {actions && <span className="dr-row-do">{actions}</span>}
      {children}
    </li>
  );
}

/** A leaf from a wall calendar. `day` is YYYY-MM-DD. */
export function DayLeaf({ day, tint = "sky" }: { day: string; tint?: Tint }) {
  const d = new Date(`${day.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  return (
    <span className="dr-leaf" data-tint={tint} aria-hidden="true">
      <small>{d.toLocaleDateString(undefined, { month: "short", timeZone: "UTC" })}</small><b>{d.getUTCDate()}</b>
    </span>
  );
}

/** The slip a shopper is shown at checkout for a pickup or a hand delivery. */
export function CheckoutSlip({ mark, name, price, lines }: { mark: Mark; name: string; price: string; lines: Array<string | undefined> }) {
  const shown = lines.map((l) => (l || "").trim()).filter(Boolean);
  return (
    <div className="dr-slip" data-tint={mark.tint} aria-hidden="true">
      <span className="dr-slip-top"><MarkChip mark={mark} /><b>{price}</b></span>
      <strong>{name}</strong>
      {shown.map((l, i) => <span key={i}>{l}</span>)}
      <small>What shoppers see at checkout</small>
    </div>
  );
}

/** The parcel being shipped, drawn to its own proportions (length, width and height in any one unit). */
export function ParcelSketch({ length, width, height }: { length: number; width: number; height: number }) {
  const sides = [length, width, height].map((n) => (Number.isFinite(n) && n > 0 ? n : 1));
  const cos = 0.866, sin = 0.5;
  const scale = Math.min(118 / ((sides[0] + sides[1]) * cos), 96 / ((sides[0] + sides[1]) * sin + sides[2]));
  const [l, w, h] = sides.map((n) => Math.max(4, n * scale));
  const x = 70 + ((w - l) * cos) / 2, y = 60 + ((l + w) * sin + h) / 2; // the corner nearest you, on the ground
  const at = (a: number, b: number, c: number) => `${(x + (a - b) * cos).toFixed(1)},${(y - (a + b) * sin - c).toFixed(1)}`;
  const face = (...points: string[]) => points.join(" ");
  return (
    <svg className="dr-parcel" viewBox="0 0 140 120" aria-hidden="true">
      <polygon data-face="left" points={face(at(0, 0, 0), at(0, w, 0), at(0, w, h), at(0, 0, h))} />
      <polygon data-face="right" points={face(at(0, 0, 0), at(l, 0, 0), at(l, 0, h), at(0, 0, h))} />
      <polygon data-face="top" points={face(at(0, 0, h), at(l, 0, h), at(l, w, h), at(0, w, h))} />
      <polygon data-face="tape" points={face(at(l * 0.43, 0, h), at(l * 0.57, 0, h), at(l * 0.57, w, h), at(l * 0.43, w, h))} />
    </svg>
  );
}

/** A bought label, struck through: the one about to be voided. */
export function VoidLabel({ carrier, number, cost }: { carrier?: string; number?: string; cost?: string }) {
  return (
    <div className="dr-void">
      <span className="dr-label-from">{carrier || "Label"}</span>
      <i className="dr-bars" aria-hidden="true" />
      <p><span>{number || "Tracking pending"}</span>{cost ? <strong>{cost}</strong> : null}</p>
    </div>
  );
}
