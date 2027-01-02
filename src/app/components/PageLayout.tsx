// Draws a custom page in one of the page layouts (features/site/pageLayouts.ts; styles in styles/page-layouts.css).
// PageContentSection prepares the pieces, so words, colours and fonts are the same ones Classic uses.
import type { CSSProperties, ReactNode } from "react";
import { indexRows, type PageLayoutId } from "../features/site/pageLayouts";

export type PageLayoutProps = {
  layout: Exclude<PageLayoutId, "classic">;
  /** Column width and spacing of the page. */
  frame: { className: string; style: CSSProperties };
  title: ReactNode; eyebrow: ReactNode; intro: ReactNode; facts: ReactNode; button: ReactNode;
  /** The framed picture, or null when the page has none (the layout then closes up to one column). */
  picture: ReactNode;
  side: "left" | "right";
  text: { html: string; className: string; style: CSSProperties; id: string } | null;
  vars: Record<string, string | number | undefined>;
  ruled: boolean;
};

export function PageLayout({ layout, frame, title, eyebrow, intro, facts, button, picture, side, text, vars, ruled }: PageLayoutProps) {
  const body = (html = text?.html || "", id: string | null = text?.id ?? null) =>
    text && html ? <div id={id ?? undefined} className={`pl-text ${text.className}`} style={text.style} dangerouslySetInnerHTML={{ __html: html }} /> : null;
  const aside = intro || facts || button;
  const inner = () => {
    if (layout === "poster") return <div className="pl-grid">{picture}<div className="pl-head">{eyebrow}{title}{intro}{facts}{button}</div>{body()}</div>;
    if (layout === "side") return (
      <div className="pl-grid">{picture}<div className="pl-side-body"><div className="pl-head">{eyebrow}{title}{intro}{facts}{button}</div>{body()}</div></div>
    );
    if (layout === "wide") return (
      <div className="pl-grid">
        <div className="pl-head">{eyebrow}{title}</div>
        <div className="pl-side-body">{aside && <div className="pl-head">{intro}{facts}{button}</div>}{body()}</div>
      </div>
    );
    if (layout === "big") return (
      <div className="pl-stack">
        <div className="pl-head">{eyebrow}{title}</div>
        {facts}
        {intro || button ? <div className="pl-grid"><div className="pl-head">{intro}{button}</div>{body()}</div> : body()}
      </div>
    );
    if (layout === "columns") return <div className="pl-stack"><div className="pl-head">{eyebrow}{title}{intro}{facts}{button}</div>{body()}</div>;
    if (layout === "quote") return (
      <div className="pl-stack">
        <div className="pl-head">{eyebrow}{title}</div>
        {intro}
        <div className="pl-grid" data-alone={!(facts || button) || undefined}>{(facts || button) && <div className="pl-head">{facts}{button}</div>}{body()}</div>
      </div>
    );
    if (layout === "notes") return (
      <div className="pl-stack">
        <div className="pl-head">{eyebrow}{title}{intro}</div>
        <div className="pl-grid" data-alone={!(facts || button) || undefined}>{body()}{(facts || button) && <div className="pl-head">{facts}{button}</div>}</div>
      </div>
    );
    const { lead, rows } = indexRows(text?.html || "");
    return (
      <div className="pl-stack">
        <div className="pl-head">{eyebrow}{title}{intro}{facts}{button}</div>
        {text && (rows.length ? (
          <div className="pl-rows" id={text.id} data-ruled={ruled || undefined}>
            {lead && <div className="pl-grid pl-row">{body(lead, null)}</div>}
            {rows.map((r, i) => (
              <div className="pl-grid pl-row" key={i}>
                <div className="pl-row-head" dangerouslySetInnerHTML={{ __html: r.heading }} />
                {body(r.body, null)}
              </div>
            ))}
          </div>
        ) : body())}
      </div>
    );
  };
  return (
    <>
      {layout === "wide" && picture}
      <div className={frame.className} data-studio-spacing="" style={frame.style}>
        <div className={`pl pl-${layout}`} data-side={side} data-bare={(!picture && (layout === "poster" || layout === "side")) || undefined} style={vars as CSSProperties}>
          {inner()}
        </div>
      </div>
    </>
  );
}
