// "On your website": where what is on this admin page shows on the website, each line opening that exact place in Studio.
// At the foot of a page (`OnYourWebsite`), or beside a book or an order (`compact`). Which lines: websiteLinks.ts.
import { ArrowLeft, ChevronRight, Palette } from "lucide-react";
import type { StudioLocation } from "../lib/studioLocation";
import { MarkChip } from "./riso/bento";
import { shownOnWebsite, type WebsiteLink } from "./websiteLinks";

export function WebsiteLinks({ name, says, links, onOpen, compact }: { name: string; says: string; links: WebsiteLink[]; onOpen: (to: StudioLocation) => void; compact?: boolean }) {
  if (!links.length) return null;
  return (
    <section className="oyw" data-compact={compact || undefined} aria-labelledby={`oyw-${name}`} data-on-your-website={name} data-print="hide">
      <div className="oyw-head">
        <MarkChip mark={{ icon: Palette, tint: "mint" }} />
        <div><h2 id={`oyw-${name}`}>On your website</h2><p>{says}</p></div>
      </div>
      <ul>{links.map((s) => (
        <li key={s.label}><button type="button" onClick={() => onOpen(s.to)}><span>{s.label}</span><ChevronRight size={16} aria-hidden /></button></li>
      ))}</ul>
    </section>
  );
}

export function OnYourWebsite({ page, subTab, onOpen }: { page: string; subTab?: string; onOpen: (to: StudioLocation) => void }) {
  const links = shownOnWebsite(page, subTab);
  return <WebsiteLinks name={page} links={links} onOpen={onOpen} says={links.length > 1 ? "Change how these look in Studio." : "Change how this looks in Studio."} />;
}

/** On a page that Studio opened: the way back to the page and the settings it was left at. */
export const BackToDesigner = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" className="oyw-back" data-back-to-designer onClick={onClick}><ArrowLeft size={16} aria-hidden /><span>Back to designer<em> · {label}</em></span></button>
);

/** Brings one card of the page just opened into view, once it is drawn (Settings reads the shop first). */
export function showCard(id: string, tries = 40): void {
  const card = document.getElementById(id);
  if (!card || !card.offsetParent) { if (tries) window.setTimeout(() => showCard(id, tries - 1), 150); return; }
  card.scrollIntoView({ block: "start" });
  card.focus({ preventScroll: true });
}
