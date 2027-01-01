// The look of the site: every page, colour, menu and picture, each opening the page editor (Studio) at that place. Nothing is
// changed here. Studio keeps its own draft; this only says whether one is waiting to be published.
import { useEffect, useState } from "react";
import { adminApi } from "../api";
import { DESIGN_SWATCHES, designPages } from "../DesignPage";
import { fetchDesignerSoon } from "../studio/fetchDesigner";
import { menuRowsFor } from "../studio/menuPlaces";
import { openWorkspaceSoon, watchWorkspace } from "../themeStore";
import { getCopy } from "../../features/site/storeCopy";
import { designEqual } from "../../features/site/designEqual";
import { studioHash, type StudioLocation } from "../../lib/studioLocation";
import { Btn, Failed, Gap, InSheet, List, PageTop, Pill, Row, Say, Screen, Sec, Waiting, usePh } from "./kit";
import type { IconName } from "./icons";
import { useLoad } from "./useLoad";
import { dayWords } from "./orderWork";

/** The shop's own pages, beside the ones in `designPages`. */
const SHOP: Array<[name: string, at: StudioLocation]> = [
  ["Shop", { templateId: "storefront" }], ["A category", { templateId: "collectionPage" }], ["Bag and checkout", { templateId: "cartPage" }], ["After paying", { templateId: "cartPage", after: "paid" }],
  ["Artists", { templateId: "artistsPage" }], ["One artist", { templateId: "artistPage" }], ["Bookshops", { templateId: "tradePage" }], ["Link page", { templateId: "linkPage" }],
  ["Account", { templateId: "accountPage" }], ["Where's my order", { templateId: "trackingPage" }], ["Saved books", { templateId: "wishlistPage" }], ["Page not found", { templateId: "page404" }],
];
const MORE: Array<[icon: IconName, name: string, words: string, at: StudioLocation]> = [
  ["image", "Photos and files", "Everything you've uploaded", { leftTab: "media" }], ["pencil", "Words and labels", "Buttons, messages, small print", { leftTab: "text" }], ["tag", "Categories", "And the order they sit in", { leftTab: "menus" }],
  ["spark", "Themes", "Ready looks, and yours", { leftTab: "themes" }], ["star", "Brand kit", "Logo, colours and letters in one go", { tool: "brand" }], ["cal", "Plan a change", "Put something up on a day", { tool: "plan" }],
  ["history", "Versions", "Go back to how it was", { tool: "versions" }], ["check", "Check the page", "Links, photos, easy to read", { tool: "check" }],
];
const font = (name: unknown, kind: string) => ({ fontFamily: `"${String(name || "").replace(/["\\]/g, "")}", ${kind}` });
type Draft = { design: any; at?: string };

export function Look() {
  const ph = usePh(), settings = ph.admin.settings, { data: pages, failed, again } = useLoad<any[]>("pages", () => adminApi.getPages());
  const [draft, setDraft] = useState<Draft | null>(null);
  useEffect(() => watchWorkspace((w) => setDraft({ design: w.draft, at: w.updatedAt }), () => { /* shown as it is on the site */ }), []);
  // The page editor's code comes while this screen is being read.
  useEffect(() => { const t = window.setTimeout(fetchDesignerSoon, 1500); return () => window.clearTimeout(t); }, []);
  const live = settings?.design, design = draft?.design || settings?.draftDesign || live || {};
  const waiting = !!draft?.design && !!live && !designEqual(draft.design, live);
  const go = (at: StudioLocation) => { openWorkspaceSoon(settings); ph.go(studioHash(at)); };
  const own = pages ? designPages(pages) : [], c = (key: string, usual: string) => String(design[key] || usual);
  const shopPages = () => ph.openSheet({ title: "Your shop's pages", node: <InSheet><List>{SHOP.map(([t, at]) => <Row key={t} lo t={t} onClick={() => go(at)} />)}</List></InSheet> });
  return (
    <Screen top={<PageTop title="Look of the site" />} foot={<Btn k w icon="palette" onClick={() => go({})}>Change the site</Btn>}>
      <button type="button" className="site" onClick={() => go({ templateId: "heroPage" })} aria-label="Change Home" style={{ background: c("backgroundColor", "#ffffff"), color: c("textColor", "#1f1e1b") }}>
        <b style={font(design.headingFont || "Anton", "Impact, sans-serif")}>{getCopy(design, "siteName")}</b>
        <span style={font(design.bodyFont || design.font || "Archivo", "sans-serif")}>Words look like this</span>
        <i style={{ background: c("buttonColor", c("textColor", "#1f1e1b")), color: c("buttonTextColor", c("backgroundColor", "#ffffff")) }}>Add to bag</i>
      </button>
      {waiting && <><Gap /><Say icon="pencil">You have changes that aren't on your site yet{draft?.at ? `, saved ${dayWords(draft.at)}` : ""}. Publish them from the page editor.</Say></>}
      <Sec title="Pages" />
      {!pages ? (failed ? <Failed what="Your pages" retry={() => { void again(); }} /> : <Waiting label="Loading your pages" />) : <List>
        {own.map((p) => <Row key={p.id} lo icon={p.id === "home" ? "today" : p.id === "book" ? "books" : "doc"} t={p.name} end={p.live ? undefined : <Pill>Draft</Pill>} onClick={() => go(p.open)} />)}
        <Row lo icon="grid" t="Shop, checkout and the rest" end={SHOP.length} onClick={shopPages} />
      </List>}
      <Sec title="On every page" />
      <List>
        <Row icon="palette" t="Colours" d={<span className="dots">{DESIGN_SWATCHES.map((s) => <i key={s.key} title={s.label} style={{ background: String(design[s.key] || "transparent") }} />)}</span>} onClick={() => go({ setting: "colors/main" })} />
        <Row icon="pencil" t="Letters" d={`${design.headingFont || "Anton"}, ${design.bodyFont || design.font || "Archivo"}`} onClick={() => go({ setting: "type/fonts" })} />
        {pages && menuRowsFor({ design, settings, pages }).map((m) => <Row key={m.at} icon={m.at === "top" ? "up" : "down"} t={m.name} d={m.links} onClick={() => go({ ...m.to, templateId: "heroPage" })} />)}
      </List>
      <Sec title="More" />
      <List>{MORE.map(([icon, t, d, at]) => <Row key={t} icon={icon} t={t} d={d} onClick={() => go(at)} />)}</List>
    </Screen>
  );
}
