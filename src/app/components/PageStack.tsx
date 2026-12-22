import { Fragment, type ReactNode } from "react";
import { TemplateSections } from "./sectionRender";
import { composeParts, isPart } from "../features/site/pageParts";
import { sectionsSurface } from "../features/site/templateAlternates";

const inPreview = () => typeof window !== "undefined" && window.location.search.includes("preview=true");

/** A page's stored sections, built-in parts included (features/site/pageParts.ts). */
export const storedSections = (design: any, surface: string): any[] =>
  design?.[sectionsSurface(design, surface)]?.sections || [];

/**
 * Draws one stretch of a page in order: runs of sections, and the built-in parts between them. A part is the page's
 * own markup, unwrapped on the live shop; the preview marks it so Studio can point at it.
 */
export function PageStack({ design, surface, items, parts, books = [] }: {
  design: any; surface: string; items: any[]; parts: Record<string, ReactNode>; books?: any[];
}) {
  const out: ReactNode[] = [];
  let run: any[] = [];
  let drawn = 0;
  const flush = () => {
    if (!run.length) return;
    out.push(<TemplateSections key={run[0].id} design={design} templateId={surface} books={books} sections={run} indexOffset={drawn} />);
    drawn += run.length;
    run = [];
  };
  for (const item of items) {
    if (!isPart(item)) { run.push(item); continue; }
    flush();
    const id = String(item.settings?.part);
    out.push(<Fragment key={`part:${id}`}>
      {inPreview() ? <div data-fm-part={id} style={{ display: "contents" }}>{parts[id]}</div> : parts[id]}
    </Fragment>);
  }
  flush();
  return <>{out}</>;
}

/**
 * A page whose built-in content is one part (checkout form, wishlist, account…). `sectionsFirst` is for a layout that
 * has always drawn its sections above the content: it keeps doing so until the owner arranges the page.
 */
export function PartPage({ design, surface, part, books, sectionsFirst, children }: {
  design: any; surface: string; part: string; books?: any[]; sectionsFirst?: boolean; children: ReactNode;
}) {
  const stored = storedSections(design, surface);
  let items = composeParts(surface, stored).head;
  if (sectionsFirst && !stored.some(isPart)) items = [...items.slice(1), items[0]];
  return <PageStack design={design} surface={surface} books={books} items={items} parts={{ [part]: children }} />;
}
