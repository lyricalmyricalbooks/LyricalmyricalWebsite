/* The finished parts that the inventory app draws too (look/one-parts.css is the same file in both). The page top, lists,
   pop-ups, menus and buttons are in components.tsx; new screens are built from these two files and nothing of their own. */
import type { ReactNode } from "react";
import { ONE_ART } from "./one-art";

export type Art = keyof typeof ONE_ART;
/** mint is money, sky is stock, lilac is people, apricot waits for the owner. */
/** The cover of the one book a pop-up is about, for its `lead`. A book with no photo gets a drawn cover. */
export function BookLead({ book }: { book: { title?: string; author?: string; photoUrl?: string; photos?: Array<{ url?: string }> } }) {
  const photo = book.photoUrl || book.photos?.[0]?.url;
  return <span className="pt-book" aria-hidden="true">{photo ? <img src={photo} alt="" /> : <span className="is-lilac"><b>{book.title || "Untitled"}</b><small>{book.author}</small></span>}</span>;
}

export type PartTint = "mint" | "sky" | "lilac" | "apricot";

/** A small drawing of what the place is about. The markup is our own (one-art.ts), never anything typed by a person. */
export function PartArt({ name }: { name: Art }) {
  return <svg className="pt-art" viewBox="0 0 140 100" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ONE_ART[name] }} />;
}

/** Nothing here yet: what will be here, the way to start, and a picture. The first button is the black one. */
export function FirstPage({ title, line, action, art = "shelf", tint = "mint", small, alert }: {
  title: string; line?: string; action?: ReactNode; art?: Art; tint?: PartTint; small?: boolean; /** It went wrong, so it is read out. */ alert?: boolean;
}) {
  return (
    <div className={small ? "pt-first is-small" : "pt-first"} role={alert ? "alert" : undefined}>
      <div className={`pt-first-in is-tint is-${tint}`}>
        <div>
          <h3>{title}</h3>
          {line && <p>{line}</p>}
          {action && <div className="pt-first-do">{action}</div>}
        </div>
        <PartArt name={art} />
      </div>
    </div>
  );
}

/** Nothing in this view: a search or a filter found none, or a short list is clear. Grey and quiet, with the way back. */
export function NoneHere({ title, line, action, left }: { title: string; line?: string; action?: ReactNode; left?: boolean }) {
  return <div className="pt-none" data-left={left ? "" : undefined}><strong>{title}</strong>{line && <span>{line}</span>}{action}</div>;
}

/** A list on its way, in the shape of its rows, so nothing jumps when it arrives. */
export function ListComing({ label, rows = 3, page }: { label: string; rows?: number; /** With its search and filters above. */ page?: boolean }) {
  return (
    <div className="pt-wait" role="status" aria-live="polite">
      <span className="rp-sr-only">{label}</span>
      {page && <div className="is-top" aria-hidden="true"><i /><i /><i /><i /></div>}
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden="true"><b><i /></b><span><i /><i /></span><span><i /><i /></span><span><i /><i /></span><i /></div>
      ))}
    </div>
  );
}
