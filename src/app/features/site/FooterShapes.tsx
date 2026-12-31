import { useState, type CSSProperties, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { FooterMenu, MenuLink } from "../../components/StoreMenu";
import { ResponsiveImage } from "../../components/ResponsiveImage";
import type { FooterGroupShown } from "./footerNavigation";
import { inviteHeading, movingLine, ticketPaper, type FooterShape } from "./footerShapes";
import { boxedName, footerShapeCss, linkRowSize, movingRepeats, movingSeconds, placeCells, tileTone, type FooterCell } from "./footerShapeParts";
import { contrastRatio } from "./colorSchemes";
import { regionProps } from "./storefrontRegions";
import { getCopy } from "./storeCopy";
import type { MenuItem } from "./storeMenu";

/** What the footer has to show, each piece drawn once by StoreFooter. A piece the shop doesn't show is empty. */
export type FooterPieces = {
  shape: FooterShape; design: any; groups: FooterGroupShown[]; name: string; nameStyle: CSSProperties; logo: ReactNode; /** The name stays under the logo. */ both?: boolean; about: string; place: string; email: string;
  signup: ReactNode; hours: ReactNode; laws: ReactNode; smallPrint: ReactNode; bits: ReactNode; photo: { url: string } | null;
  /** The shop's email, said beside its Contact link. */
  contact: string;
};

const linkCount = (items: MenuItem[]): number => items.reduce((n, i) => n + 1 + linkCount(i.children || []), 0);
/** Every link in one list, the ones under another right after it. */
const flat = (groups: FooterGroupShown[]) => groups.flatMap((g) => { const open = (items: MenuItem[]): { item: MenuItem; copyKey?: string }[] => items.filter((i) => !i.hidden).flatMap((item) => [{ item, copyKey: g.copyKeys[item.id] }, ...open(item.children || [])]); return open(g.items); });

function MovingLine({ design, line }: { design: any; line: string }) {
  const [still, setStill] = useState(false);
  const mark = String(getCopy(design, "footerMovingMark") ?? ""), half = movingRepeats(line);
  const label = String(getCopy(design, still ? "footerMovingPlay" : "footerMovingPause") ?? "");
  return <div className="fm-fx-line" data-still={still ? "" : undefined} data-studio-target="copy:Footer|style:footer" data-studio-label="Footer moving line" style={{ "--fx-time": `${movingSeconds(design)}s` } as CSSProperties}>
    <p className="sr-only">{line}</p>
    <div className="fm-fx-run" aria-hidden="true">{[0, 1].map((side) => <span key={side}>{Array.from({ length: half }, (_, i) => <span key={i} data-studio-copy={getCopy(design, "footerMovingLine") ? "footerMovingLine" : undefined}>{line}<i>{mark}</i></span>)}</span>)}</div>
    <button type="button" className="fm-fx-pause" aria-label={label} title={label} onClick={() => setStill(!still)}>{still ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}</button>
  </div>;
}

/** The six footers built differently from columns over a bar (footerShapes.ts). StoreFooter hands over its pieces. */
export function FooterShapes(p: FooterPieces) {
  return <><style>{footerShapeCss(p.design)}</style>{drawn(p)}</>;
}

function drawn(p: FooterPieces) {
  const { design: d, shape, groups } = p;
  const name = (most: number) => (p.logo || p.name) && <p className="fm-fx-name" style={{ ...p.nameStyle, ...boxedName(p.name, d, most) }} data-studio-target="style:footer|style:logo" data-studio-label="Footer big name">{p.logo}{(!p.logo || p.both) && <span>{p.name}</span>}</p>;
  const words = (p.about || p.place || p.email) && <div {...regionProps("footerBrand")} className="fm-fx-words" data-studio-target="copy:Footer|style:logo|style:catalogElements" data-studio-label="Footer brand">
    {p.about && <p><span data-studio-copy="footerAbout">{p.about}</span></p>}
    {p.place && <p><span data-studio-copy="footerLocation">{p.place}</span></p>}
    {p.email && <p><a href={`mailto:${p.email}`} className="break-words">{p.email}</a></p>}
  </div>;
  const small = <div {...regionProps("footerBottom")} className="fm-fx-small" data-studio-target="copy:Footer|style:footer|style:catalogElements" data-studio-label="Footer bottom bar">{p.laws}{p.smallPrint}<div className="fm-fx-bits">{p.bits}</div></div>;
  const group = (g: FooterGroupShown) => <nav key={g.id} aria-label={g.heading || undefined} data-studio-target={g.id === "collections" ? "menus:categories|copy:Footer|style:footer" : "menus:footer|copy:Footer|style:footer"} data-studio-label={g.id === "collections" ? "Footer collections" : "Footer navigation groups"} data-footer-group={g.id}>
    <p className="fm-footer-heading"><span data-studio-copy={g.copyKey}>{g.heading}</span></p>
    <div className="fm-footer-list"><FooterMenu items={g.items} copyKeys={g.copyKeys} /></div>
  </nav>;
  const picture = p.photo && <ResponsiveImage src={p.photo.url} media={d.footerPhotoUrl__media} alt="" loading="lazy" decoding="async" sizes={shape === "tiles" ? "(max-width: 767px) 50vw, 30vw" : "(max-width: 767px) 100vw, 50vw"} />;

  if (shape === "boxes" || shape === "tiles") {
    const pieces: { kind: FooterCell; key: string; body: ReactNode }[] = [
      { kind: "signup", key: "signup", body: p.signup },
      ...groups.map((g) => ({ kind: "group" as const, key: g.id, body: group(g) })),
      { kind: "hours", key: "hours", body: p.hours },
      { kind: "picture", key: "picture", body: shape === "tiles" && picture },
      { kind: "name", key: "name", body: (words || p.name) && <>{words}{name(shape === "tiles" ? 104 : 190)}</> },
      { kind: "small", key: "small", body: small },
    ];
    let turn = 0;
    return <div className="fm-fx"><div className="fm-fx-grid">
      {placeCells(pieces.filter((x) => x.body)).map(({ cell, wide, phone }) => {
        const tone = shape === "tiles" ? tileTone(d, cell.kind, cell.kind === "name" || cell.kind === "small" ? 0 : turn++, Boolean(p.logo)) : null;
        return <div key={cell.key} className="fm-fx-cell" data-cell={cell.kind} data-row={cell.kind === "small" && wide === 4 ? "" : undefined} style={{ "--w": wide, "--p": phone, ...(tone ? { "--t": tone.bg, "--ti": tone.ink } : {}) } as CSSProperties}>{cell.body}</div>;
      })}
    </div></div>;
  }
  if (shape === "links") {
    const rows = flat(groups);
    return <div className="fm-fx">
      {rows.length > 0 && <nav {...regionProps("footerLinks")} aria-label={groups[0].heading || undefined} className="fm-fx-rows" data-two={rows.length > 8 ? "" : undefined} style={{ "--row": `${linkRowSize(rows.length)}px` } as CSSProperties} data-studio-target="menus:footer|copy:Footer|style:footer" data-studio-label="Footer navigation groups">
        {rows.map(({ item, copyKey }) => {
          const note = item.note?.trim() || (item.id === "footer-contact" && p.contact ? p.contact : "");
          return <div key={item.id} className="fm-fx-row" data-strong={item.strong ? "" : undefined}>
            <MenuLink item={item} copyKey={copyKey} className="" />{note && <small>{note}</small>}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 19 19 5M8 5h11v11" /></svg>
          </div>;
        })}
      </nav>}
      <div className="fm-fx-foot">{(p.name || words) && <div className="fm-fx-who">{name(40)}{words}</div>}{p.hours}{p.signup}{small}</div>
    </div>;
  }
  if (shape === "picture") {
    const invite = inviteHeading(d), text = String(getCopy(d, "footerInviteText") ?? "").trim();
    // Without a picture that half is the shop's accent with its name on it; the name then isn't said twice.
    const named = !picture && Boolean(p.name || p.logo);
    return <div className="fm-fx">
      {(picture || named) && <div className="fm-fx-pic" data-studio-target="style:footer" data-studio-label="Footer photo">{picture || name(200)}</div>}
      <div className="fm-fx-side">
        <div>
          {invite ? <h3 className="fm-fx-invite"><span data-studio-copy="footerInviteHeading">{invite}</span></h3> : !named && p.name && <p className="fm-fx-invite" style={p.nameStyle}>{p.logo}{(!p.logo || p.both) && <span>{p.name}</span>}</p>}
          {text && <p className="fm-fx-words"><span data-studio-copy="footerInviteText">{text}</span></p>}{words}
        </div>
        {p.signup}
        {(groups.length > 0 || p.hours) && <div className="fm-fx-cols">{groups.map(group)}{p.hours}</div>}
        {small}
      </div>
    </div>;
  }
  if (shape === "ticket") {
    const paper = ticketPaper(d), accent = String(d?.primaryColor || ""), count = groups.reduce((n, g) => n + linkCount(g.items), 0);
    const parts = [p.name || words ? "name" : "", p.hours ? "hours" : "", groups.length ? "links" : ""].filter(Boolean);
    return <div className="fm-fx">
      {parts.length > 0 && <div className="fm-fx-paper" data-lone={parts.length === 1 && groups.length ? "" : undefined} style={{ "--n": Math.max(1, parts.length - 1), "--paper": paper.bg, "--paper-ink": paper.ink, "--paper-name": (contrastRatio(accent, paper.bg) ?? 0) >= 3 ? accent : "inherit" } as CSSProperties}>
        {(p.name || words) && <div className="fm-fx-part">{name(112)}{words}</div>}
        {p.hours && <div className="fm-fx-part">{p.hours}</div>}
        {groups.length > 0 && <div className="fm-fx-part" data-many={count > 6 ? "" : undefined}>{groups.length > 1 && count > 6 ? <div className="fm-fx-pair">{groups.map(group)}</div> : groups.map((g) => group({ ...g, heading: "", copyKey: undefined }))}</div>}
      </div>}
      <div className="fm-fx-stub">{p.signup}{small}</div>
    </div>;
  }
  const columns = groups.length + (p.hours ? 1 : 0), beside = p.signup || words;
  return <div className="fm-fx">
    {(movingLine(d) || p.name) && <MovingLine design={d} line={movingLine(d) || p.name} />}
    <div className="fm-fx-body" data-plain={beside ? undefined : ""} style={{ "--n": Math.max(1, columns) } as CSSProperties}>
      {groups.map(group)}{p.hours}{beside && <div className="fm-fx-last">{p.signup}{words}</div>}
    </div>
    {small}
  </div>;
}
