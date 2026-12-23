// The small pieces the Overview's designed pages share (OverviewPages.tsx, OverviewPeople.tsx, OverviewSearchHealth.tsx).
import type { ReactNode } from "react";
import { withGlyph } from "../riso/bento";
import { smallPhotoUrl } from "../../features/site/photoSources";
import type { Delta } from "./overviewPages";

export const Mono = ({ children, className = "" }: { children: ReactNode; className?: string }) => <div className={`ovp-mono ${className}`}>{children}</div>;
export const Pill = ({ d, className = "" }: { d: Delta; className?: string }) => <span className={`ovp-pill ${className}`} data-tone={d.tone}>{withGlyph(d.text)}</span>;
export const Wait = ({ children = "Loading…" }: { children?: ReactNode }) => <p className="ovp-wait" role="status">{children}</p>;
export const Failed = ({ what, onRetry }: { what: string; onRetry?: () => void }) => (
  <p className="ovp-wait">{what} could not be loaded.{onRetry && <> <button type="button" className="ovp-link" onClick={onRetry}>Try again</button></>}</p>
);

export function CoverBlock({ book, title, size }: { book: any; title: string; size: "sm" | "md" | "lg" }) {
  const url = smallPhotoUrl(book?.photos?.[0], 80);
  return url ? <img className="ovp-cover" data-size={size} src={url} alt="" loading="lazy" decoding="async" />
    : <span className="ovp-cover" data-size={size} aria-hidden="true">{title.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase()}</span>;
}
