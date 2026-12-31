import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, ChevronRight, Copy, ExternalLink, LayoutTemplate, Plus, Sparkles, Trash2 } from "lucide-react";
import { adminApi } from "../api";
import { autoSeo, duplicatePage, missingSeo, movePage, seoHints } from "../pageInsights";
import { dataUrlToFile, firstBodyImage, pageBodyText, pastedImageSources, replaceImageSources } from "../../features/site/pageBody";
import { PageBodyEditor, uploadPagePicture } from "./PageBodyEditor";
import { ImageUploadButton } from "./ImageUploadButton";
import { mainUrl } from "./mediaLibrary";
import { useMediaPicker } from "./mediaPicker";
import { uploadErrorMessage } from "./mediaUpload";
import type { Page } from "../../features/site/types";
import { reconcileSavedPage } from "./studioWorkflow";
import { askAi } from "../aiWriter";
import { googleAnalyticsApi } from "../googleAnalytics";
import { searchConsoleInspectUrl, summarizeSubmitAnswer } from "../googleIndex";
import { PAGE_STARTERS, pageFromStarter, type PageStarter } from "./pageStarters";

// Where a page's link appears on the shop. "Header and footer" is the old "Include in the storefront header"
// (header pages have always been in the footer too); "Footer only" sets `showInFooter` (footerNavigation `pageInFooter`).
const LINK_PLACEMENTS = [
  { id: "both", label: "Header and footer", hint: "(the default for new pages)", short: "In header & footer" },
  { id: "footer", label: "Footer only", hint: "(e.g. Stockists, FAQ)", short: "Footer only" },
  { id: "none", label: "Not linked", hint: "(reachable by its web address only)", short: "Not in menus" },
] as const;
const linkPlacement = (p: Partial<Page>) => (p.showInNav ?? true) ? "both" : p.showInFooter ? "footer" : "none";
import { ActionMenu, EmptyState, StatusBadge, useConfirm } from "../riso/components";
import { friendlyError } from "./friendlyError";
import { MENU_NAMES, menuWords, type MenuAt, type MenuPlace } from "./menuPlaces";

const btn = "studio-btn inline-flex items-center gap-1.5 px-3 h-9 disabled:opacity-40 disabled:cursor-not-allowed";
const btnPrimary = "studio-btn studio-btn-primary inline-flex items-center gap-1.5 px-4 h-9 disabled:opacity-40 disabled:cursor-not-allowed";
const input = "studio-pg-input w-full";

const toSlug = (t: string) => t.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").trim();
const publicUrl = (slug?: string) => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/page/${slug || ""}`;

type Say = (kind: "ok" | "err", text: string) => void;

const asIs = (title: string) => title;

/** Custom storefront pages, managed inside the Studio editor (Pages tab). Pages save immediately — they are not part of the theme draft. */
export function StudioPages({ menuLinks, onOpenMenu, startNew, onNewPage, pages, setPages, say, onEditSections, onDraft, onShow, onReorder, onAddressChange, openSlug, active = true, onBusy, loadError = false, onRetryLoad, formatTitle = asIs, fillSeoRequest }: {
  /** The links of the website's two menus that lead to a page, and the way to open one of them. */
  menuLinks?: (slug: string) => MenuPlace[];
  onOpenMenu?: (at: MenuAt, key?: string) => void;
  /** Counts up each time "Add a page" is chosen in All pages: the ways to start one show. */
  /** Changing nonce = start a blank page. */
  startNew?: number;
  /** New page opens the finished pages (StudioAddPage.tsx) in place of the outlines here. */
  onNewPage?: () => void;
  pages: Page[]; setPages: (fn: (p: Page[]) => Page[]) => void; say: Say; onEditSections: (slug: string) => void;
  /** A saved page moved from /page/<from> to /page/<to>: Studio repoints menu links and forwards the old address. */
  onAddressChange?: (from: string, to: string, wasPublished: boolean) => Promise<string | void> | string | void;
  /** Receives the page being edited (unsaved) so the preview can show it before Save; null when closed. */
  onDraft?: (page: Partial<Page> | null) => void;
  /** Called with a page's address when it is opened or first saved, so the preview can show that page. */
  onShow?: (slug: string) => void;
  /** Called with the pages in their new order after an up/down move, so the header bar follows. */
  onReorder?: (ordered: Page[]) => void;
  /** Opens this page's editor (set by Studio's Find anything); `nonce` re-triggers the same slug. */
  openSlug?: { slug: string; nonce: number } | null;
  active?: boolean;
  onBusy?: (busy: boolean) => void;
  loadError?: boolean;
  onRetryLoad?: () => void;
  /** The shop's tab-title format (Text & labels › Site & sharing › Other pages' tab title), so search
   *  titles are measured and previewed as shoppers' browsers and Google receive them. */
  formatTitle?: (title: string) => string;
  /** Changing nonce = run "Fill in missing search listings" (Studio's Find anything command). */
  fillSeoRequest?: number;
}) {
  const [askConfirm, confirmNode] = useConfirm();
  const media = useMediaPicker();
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState<Partial<Page> | null>(null);
  const [original, setOriginal] = useState("");
  const [isNew, setIsNew] = useState(false);
  const [slugEdited, setSlugEdited] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filling, setFilling] = useState(false);
  const locked = useRef(false);
  const [error, setError] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [submitFeedback, setSubmitFeedback] = useState<ReturnType<typeof summarizeSubmitAnswer> | null>(null);
  // New page › the starter gallery (Block library 3.0).
  const [starters, setStarters] = useState(false);
  const dirty = !!editing && JSON.stringify(editing) !== original;
  useEffect(() => { onDraft?.(dirty ? editing : null); }, [dirty, editing, onDraft]);
  useEffect(() => () => onDraft?.(null), [onDraft]);
  const ordered = useMemo(() => [...pages].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), [pages]);

  // Bumped each time a page opens, so a slow AI draft never lands on a different page.
  const openCount = useRef(0);
  const open = (p: Partial<Page>, fresh: boolean) => { openCount.current += 1; setEditing(p); setOriginal(JSON.stringify(p)); setIsNew(fresh); setSlugEdited(!fresh); setError(""); setSubmitFeedback(null); if (!fresh && p.slug) onShow?.(p.slug); };
  const openStarter = (starter: PageStarter) => {
    setStarters(false);
    open(pageFromStarter(starter, pages), true);
    if (starter.id !== "blank") say("ok", `${starter.label} page started as a draft. Replace the words in [brackets], then tick Published and Save.`);
  };
  useEffect(() => { if (startNew) openStarter(PAGE_STARTERS[0]); }, [startNew]); // eslint-disable-line react-hooks/exhaustive-deps
  // Requests already handled, so a page list refresh doesn't reopen the page; an unmatched request waits for the pages to load.
  const handledOpen = useRef<number | null>(null);
  useEffect(() => {
    if (!openSlug || handledOpen.current === openSlug.nonce) return;
    const page = pages.find((p) => p.slug === openSlug.slug);
    if (!page) return;
    handledOpen.current = openSlug.nonce;
    if (editing && editing.id === page.id) { onShow?.(page.slug); return; }
    (async () => {
      if (locked.current) return;
      if (dirty && !(await askConfirm({ title: "Discard page changes?", message: `Your unsaved changes to “${editing?.title || "this page"}” will be lost if you open “${page.title}”.`, confirmLabel: "Discard and open" }))) return;
      open(page, false);
    })();
  }, [openSlug?.nonce, pages]); // eslint-disable-line react-hooks/exhaustive-deps
  const back = async () => {
    if (locked.current) return;
    if (dirty && !(await askConfirm({ title: "Discard page changes?", message: "Your unsaved changes to this page will be lost.", confirmLabel: "Discard changes" }))) return;
    openCount.current += 1;
    setEditing(null);
  };

  async function save() {
    if (!editing || locked.current) return;
    if (uploading) return setError("Wait for the pictures to finish uploading.");
    if (!editing.title?.trim()) return setError("Give the page a title.");
    if (!editing.slug?.trim()) return setError("A web address is required.");
    if (pages.some((p) => p.slug === editing.slug && p.id !== editing.id)) return setError("Another page already uses this web address.");
    const captured = JSON.parse(JSON.stringify(editing));
    // What the editor held before pasted pictures were uploaded, so a body left untouched during the save takes the uploaded links.
    const sent = JSON.parse(JSON.stringify(editing));
    locked.current = true; setError(""); setSaving(true); onBusy?.(true);
    try {
      // Pasted pictures arrive as data: text; upload them so the page record stays small and loads fast.
      const pasted = pastedImageSources(captured.body || "");
      if (pasted.length) {
        const swaps: Record<string, string> = {};
        for (const [i, src] of pasted.entries()) {
          const file = dataUrlToFile(src, `${captured.slug || "page"}-picture-${i + 1}`);
          if (!file) throw new Error("A pasted picture couldn't be read. Remove it and add it again with Add pictures.");
          try { swaps[src] = (await uploadPagePicture(media, file)).url; }
          catch (err) { throw new Error(uploadErrorMessage(err)); }
        }
        captured.body = replaceImageSources(captured.body, swaps);
      }
      let next: Page;
      if (isNew) { next = await adminApi.createPage(captured); setPages((prev) => [...prev, next]); setIsNew(false); setSlugEdited(true); if (next.slug) onShow?.(next.slug); }
      else { next = await adminApi.updatePage(captured.id!, captured); setPages((prev) => prev.map((p) => (p.id === next.id ? next : p))); }
      const before = isNew ? null : JSON.parse(original || "null");
      setEditing(current => reconcileSavedPage(current, sent, next)); setOriginal(JSON.stringify(next));
      const moved = before?.slug && next.slug && before.slug !== next.slug;
      const followUp = moved ? await Promise.resolve(onAddressChange?.(before.slug, next.slug!, before.status === "published")).catch(() =>
        `The page's address changed, but its old links couldn't be updated. Check Navigation and Settings › URL redirects.`) : "";
      say("ok", `Page saved.${followUp ? ` ${followUp}` : ""} Any newer edits remain unsaved.`);
    } catch (e: any) { say("err", friendlyError(e, "save the page", { keepsChanges: true })); }
    finally { locked.current = false; setSaving(false); onBusy?.(false); }
  }

  useEffect(() => {
    if (!active) return;
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") { event.preventDefault(); save(); }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });

  async function remove(p: Partial<Page>) {
    if (locked.current || !p.id) return;
    if (!(await askConfirm({ title: "Delete page?", message: `“${p.title}” will be removed from the storefront and its menu. This can't be undone.`, confirmLabel: "Delete page" }))) return;
    try { await adminApi.deletePage(p.id); setPages((prev) => prev.filter((x) => x.id !== p.id)); setEditing(null); say("ok", "Page deleted."); }
    catch { say("err", "Could not delete the page."); }
  }

  // Pages whose search title or description is blank and could be written from the page itself.
  // A page hidden from search engines has no Google listing to fill in.
  const needsSeo = ordered.filter((p) => p.seoNoindex !== true && Object.keys(missingSeo(p, formatTitle)).length);
  async function fillAllSeo() {
    if (locked.current || !needsSeo.length) return;
    const count = needsSeo.length;
    if (!(await askConfirm({
      title: "Fill in missing search listings?",
      message: `${count === 1 ? "1 page has" : `${count} pages have`} a blank search title or description. Each blank one is written from that page's title and opening sentences and saved straight away. Listings you already wrote stay as they are.`,
      confirmLabel: count === 1 ? "Fill in 1 page" : `Fill in ${count} pages`,
    }))) return;
    locked.current = true; setFilling(true); onBusy?.(true);
    let done = 0;
    try {
      for (const p of needsSeo) {
        const patch = missingSeo(p, formatTitle);
        try {
          await adminApi.updatePage(p.id, { title: p.title, ...patch });
          setPages((prev) => prev.map((x) => (x.id === p.id ? { ...x, ...patch } : x)));
          done++;
        } catch { /* counted below; the rest still run */ }
      }
    } finally { locked.current = false; setFilling(false); onBusy?.(false); }
    if (done === count) say("ok", done === 1 ? "Filled in the search listing for 1 page." : `Filled in search listings for ${done} pages.`);
    else say("err", `Filled in ${done} of ${count} pages. The others couldn't be saved — try again.`);
  }

  useEffect(() => {
    if (!fillSeoRequest) return;
    if (editing) { say("ok", "Close this page first (All pages), then fill in the missing search listings."); return; }
    if (!needsSeo.length) { say("ok", "Every page already has a search title and description."); return; }
    fillAllSeo();
  }, [fillSeoRequest]); // eslint-disable-line react-hooks/exhaustive-deps

  async function move(id: string, dir: -1 | 1) {
    const updates = movePage(ordered, id, dir);
    if (!updates.length) return;
    const results = await Promise.allSettled(updates.map((u) => adminApi.updatePage(u.id, { ...pages.find((p) => p.id === u.id), order: u.order })));
    // Apply only the orders that were saved, so the list matches what the shop has.
    const savedUpdates = updates.filter((_, i) => results[i].status === "fulfilled");
    if (savedUpdates.length) {
      const next = pages.map((p) => { const u = savedUpdates.find((x) => x.id === p.id); return u ? { ...p, order: u.order } : p; });
      setPages(() => next);
      onReorder?.([...next].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)));
    }
    if (savedUpdates.length < updates.length) say("err", "Could not reorder pages. The list shows the order that was saved — try again.");
  }

  if (editing) {
    const set = (patch: Partial<Page>) => setEditing((p) => ({ ...p, ...patch }));
    const autoFill = async () => {
      const auto = autoSeo(editing, formatTitle);
      if (!auto.seoTitle && !auto.metaDescription) return setError("Write the page title and some text first, then auto-fill.");
      const blanks = missingSeo(editing, formatTitle);
      if (Object.keys(blanks).length) {
        set(blanks);
        say("ok", "Google listing filled in from the page. Check it, then Save page.");
        return;
      }
      if (auto.seoTitle === editing.seoTitle && auto.metaDescription === editing.metaDescription) return say("ok", "The Google listing already matches the page.");
      if (!(await askConfirm({ title: "Replace your Google listing?", message: "Your Google title and description will be rewritten from the page's title and opening sentences. Nothing is saved until you press Save page.", confirmLabel: "Replace" }))) return;
      set(auto);
      say("ok", "Google listing rewritten from the page. Check it, then Save page.");
    };
    // Write with AI (DeepSeek, Settings › General › AI writing assistant): same rule as Auto-fill. The storefront wraps
    // the search title in the shop's title format, so the server is told how much room that takes.
    const writeWithAi = async () => {
      if (!(editing.title || "").trim() && !pageBodyText(editing.body || "").trim()) return say("err", "Write the page title or some text first.");
      const written = (editing.seoTitle || "").trim() || (editing.metaDescription || "").trim();
      if (written && !(await askConfirm({ title: "Rewrite your Google listing with AI?", message: "The AI writes a new Google title and description from the page. Nothing is saved until you press Save page.", confirmLabel: "Rewrite" }))) return;
      setAiBusy(true);
      const opened = openCount.current;
      try {
        const out = await askAi("pageSeo", { title: editing.title || "", text: pageBodyText(editing.body || "") }, { titleSuffix: Math.max(0, formatTitle("").length) });
        if (opened !== openCount.current) return;
        const patch = { ...(out.seoTitle ? { seoTitle: out.seoTitle } : {}), ...(out.metaDescription ? { metaDescription: out.metaDescription } : {}) };
        setEditing((p) => (p && opened === openCount.current ? { ...p, ...patch } : p));
        say("ok", "Google listing drafted with AI. Check it, then Save page.");
      } catch (err: any) {
        say("err", friendlyError(err, "write the search listing with AI"));
      } finally {
        setAiBusy(false);
      }
    };
    const inMenus = !isNew && editing.slug && editing.status === "published" ? menuLinks?.(editing.slug) || [] : [];
    return (
      <div className="p-4 space-y-4">
        {confirmNode}
        <div className="flex items-center gap-2">
          <button className={btn} onClick={back} disabled={saving}><ArrowLeft size={14} /> All pages</button>
          {!isNew && editing.status === "published" && (
            <a className={btn} href={publicUrl(editing.slug)} target="_blank" rel="noreferrer"><ExternalLink size={13} /> View</a>
          )}
        </div>
        {error && <p role="alert" className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">{error}</p>}
        <label className="block">
          <span className="studio-pg-label">Page title</span>
          <input className={input} value={editing.title || ""} placeholder="e.g. About the press"
            onChange={(e) => set({ title: e.target.value, slug: slugEdited ? editing.slug : toSlug(e.target.value) })} />
        </label>
        <label className="block">
          <span className="studio-pg-label">Web address</span>
          <input className={`${input} font-mono`} value={editing.slug || ""} placeholder="about-us"
            onChange={(e) => { setSlugEdited(true); set({ slug: toSlug(e.target.value) }); }} />
          <span className="studio-hint break-all">{publicUrl(editing.slug || "…")}</span>
        </label>
        <div>
          <span className="studio-pg-label">Body</span>
          <PageBodyEditor value={editing.body || ""} onChange={(v) => set({ body: v })} onUploading={setUploading} title={editing.title} />
        </div>
        <div className="studio-pg-box space-y-3">
          <label className="studio-check"><input type="checkbox" checked={editing.status === "published"} onChange={(e) => set({ status: e.target.checked ? "published" : "draft" })} /> Published <span className="font-normal text-neutral-500">(drafts are hidden from the shop)</span></label>
          <fieldset className="space-y-1">
            <legend className="text-xs font-bold">Where the link shows</legend>
            {LINK_PLACEMENTS.map(({ id, label, hint }) => (
              <label key={id} className="flex items-start gap-2 text-xs">
                <input type="radio" className="mt-0.5" name="page-link-placement" checked={linkPlacement(editing) === id}
                  onChange={() => set({ showInNav: id === "both", showInFooter: id === "footer" })} />
                <span><span className="font-bold">{label}</span> <span className="studio-hint">{hint}</span></span>
              </label>
            ))}
          </fieldset>
          {inMenus.length > 0 && <div className="studio-pg-menus" data-page-menus>
            <p className="text-xs font-bold">Links to this page</p>
            {inMenus.map(l => <button key={`${l.at}:${l.key}`} type="button" className="studio-piece-link" disabled={saving} onClick={() => onOpenMenu?.(l.at, l.key)}>
              <span>{l.label}<small>{MENU_NAMES[l.at]}{l.off ? " · hidden for now" : ""}</small></span><ChevronRight size={16} aria-hidden="true" /></button>)}
          </div>}
        </div>
        <div className="studio-pg-box space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold">Google listing (SEO)</p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={saving} onClick={autoFill}
                title="Write the Google title and description from this page's title and opening sentences">
                <Sparkles size={13} aria-hidden /> Auto-fill from page
              </button>
              <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={saving || aiBusy} onClick={() => void writeWithAi()}
                title="Draft the Google title and description with AI (Settings › General › AI writing assistant)">
                <Sparkles size={13} aria-hidden /> {aiBusy ? "Writing…" : "Write with AI"}
              </button>
            </div>
          </div>
          <label className="studio-check"><input type="checkbox" checked={editing.seoNoindex === true} onChange={(e) => set({ seoNoindex: e.target.checked })} /> Hide from search engines <span className="font-normal text-neutral-500">(stays in the shop)</span></label>
          <input className={input} value={editing.seoTitle || ""} placeholder={editing.title || "Title on Google"} aria-label="Title on Google" onChange={(e) => set({ seoTitle: e.target.value })} />
          <textarea className="studio-pg-input w-full" rows={3} maxLength={320} aria-label="Description on Google"
            value={editing.metaDescription || ""} placeholder="A short summary shown under your title on Google…" onChange={(e) => set({ metaDescription: e.target.value })} />
          <div className="space-y-1">
            <span className="studio-pg-label">Sharing image</span>
            <div className="flex items-start gap-2">
              {(editing.seoImage || firstBodyImage(editing.body || "")) ? (
                <img src={editing.seoImage || firstBodyImage(editing.body || "")} alt="" className="w-20 h-12 object-cover rounded shrink-0" />
              ) : <div className="w-20 h-12 rounded shrink-0" aria-hidden />}
              <p className="studio-hint">
                {editing.seoImage ? "Shown when this page is shared on social media and in search results."
                  : firstBodyImage(editing.body || "") ? "Using the first picture on the page. Pick another to change it."
                  : "None yet — the shop's share image (Theme settings › Logo & wordmark) is used."}
              </p>
            </div>
            <div className="flex flex-wrap items-start gap-2">
              <ImageUploadButton label="Upload sharing image" disabled={saving}
                onUploaded={(url) => set({ seoImage: url })} />
              {media && media.status === "ready" && (
                <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={saving}
                  onClick={async () => { try { const item = await media.choose("Choose a sharing image"); if (item) set({ seoImage: mainUrl(item) }); } catch (err) { setError(uploadErrorMessage(err)); } }}>
                  Choose from library
                </button>
              )}
              {editing.seoImage && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={saving} onClick={() => set({ seoImage: "" })}>Use the page's first picture</button>}
            </div>
          </div>
          <SearchPreview url={publicUrl(editing.slug || "…")}
            title={formatTitle((editing.seoTitle || editing.title || "").trim() || "Page title")}
            description={(editing.metaDescription || "").trim() || pageBodyText(editing.body || "").substring(0, 160)} />
          <ul className="studio-hint space-y-0.5">
            {seoHints(editing.title || "", editing.seoTitle || "", editing.metaDescription || "", formatTitle).map((h) => (
              <li key={h.text}>{h.level === "good" ? "✓ " : "⚠ "}{h.text}</li>
            ))}
          </ul>
          {editing.slug && editing.status === "published" && editing.seoNoindex !== true && (
            <div className="space-y-1.5 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="rp-btn rp-btn-secondary rp-btn-sm"
                  disabled={saving || submitBusy}
                  onClick={async () => {
                    const url = publicUrl(editing.slug);
                    const opened = openCount.current;
                    setSubmitBusy(true);
                    try {
                      const res = await googleAnalyticsApi.searchConsoleSubmit([url]);
                      if (opened !== openCount.current) return;
                      const summary = summarizeSubmitAnswer(res);
                      setSubmitFeedback(summary);
                      say(summary.ok && !summary.needsFullAccess ? "ok" : "err", summary.message);
                    } catch (err: any) {
                      if (opened !== openCount.current) return;
                      const msg = friendlyError(err, "submit this page for indexing");
                      setSubmitFeedback({ ok: false, tone: "warning", message: msg, needsFullAccess: false });
                      say("err", msg);
                    } finally {
                      setSubmitBusy(false);
                    }
                  }}
                >
                  {submitBusy ? "Submitting…" : "Submit to search engines"}
                </button>
                <a
                  className="rp-btn rp-btn-ghost rp-btn-sm"
                  href={submitFeedback?.inspectUrl || searchConsoleInspectUrl(publicUrl(editing.slug))}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink size={12} aria-hidden /> Request indexing in Google
                </a>
              </div>
              {submitFeedback && (
                <p className={`text-[11px] ${submitFeedback.tone === "success" ? "text-emerald-700" : "text-amber-800"}`}>
                  {submitFeedback.message}
                  {submitFeedback.sitemapsUrl && submitFeedback.needsFullAccess && (
                    <> · <a className="underline" href={submitFeedback.sitemapsUrl} target="_blank" rel="noopener noreferrer">Open Search Console › Sitemaps</a></>
                  )}
                </p>
              )}
            </div>
          )}
        </div>
        <div className="studio-pg-foot">
          <button className={btnPrimary} onClick={save} disabled={saving || uploading || (!dirty && !isNew)}>{saving ? "Saving…" : uploading ? "Uploading pictures…" : isNew ? "Create page" : "Save page"}</button>
          {!isNew && editing.slug && <button className={btn} disabled={saving} onClick={() => onEditSections(editing.slug!)}><LayoutTemplate size={13} /> Design sections</button>}
          {!isNew && <button className={btn} data-danger aria-label="Delete page" title="Delete page" disabled={saving} onClick={() => remove(editing)}><Trash2 size={15} aria-hidden /></button>}
          {dirty && <span className="studio-pg-unsaved">Unsaved changes</span>}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-3">
      {confirmNode}
      {loadError && <div role="alert" className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg p-3 flex items-center justify-between gap-3"><span>Pages could not be loaded. Your existing list is preserved.</span><button className={btn} onClick={onRetryLoad}>Retry</button></div>}
      <p className="studio-hint">Write About, Shipping or Journal pages. A page saves straight away; it doesn't wait for Publish.</p>
      <div className="flex flex-wrap items-center gap-2">
        <button className={btnPrimary} onClick={() => onNewPage ? onNewPage() : setStarters(v => !v)} disabled={filling} aria-expanded={onNewPage ? undefined : starters} aria-controls={onNewPage ? undefined : "studio-page-starters"}><Plus size={14} /> New page</button>
        {needsSeo.length > 0 && (
          <button className={btn} onClick={fillAllSeo} disabled={filling}>
            <Sparkles size={13} aria-hidden /> {filling ? "Filling in…" : `Fill in missing search listings (${needsSeo.length})`}
          </button>
        )}
      </div>
      {starters && (
        <section id="studio-page-starters" data-studio-page-starters aria-label="Start a page from" className="studio-pg-starters"
          onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setStarters(false); } }}>
          <p className="studio-hint">Each one opens as a draft with headings and [prompts] to replace. Nothing is saved until you press Create page.</p>
          <div className="studio-pg-starter-grid">
            {PAGE_STARTERS.map((starter, i) => (
              <button key={starter.id} type="button" autoFocus={i === 0} data-page-starter={starter.id} onClick={() => openStarter(starter)} className="studio-pg-starter">
                <PageGlyph lines={starter.outline.length} tint={i} />
                <strong>{starter.label}</strong>
                <span>{starter.summary}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      {ordered.length === 0 && <EmptyState title="No pages yet" description="Add one and it can appear in your shop's menu." />}
      <ul className="studio-pg-list">
        {ordered.map((p, i) => (
          <li key={p.id} className="studio-pg-row">
            <button type="button" className="studio-pg-open" onClick={() => open({ ...p }, false)} aria-label={`Edit ${p.title}`}>
              <PageGlyph image={p.seoImage || firstBodyImage(p.body || "")} lines={i + 2} tint={i} />
              <span className="studio-pg-words">
                <strong>{p.title}</strong>
                <small>/page/{p.slug}</small>
                <span className="studio-pg-state">
                  <StatusBadge tone={p.status === "published" ? "success" : "neutral"}>{p.status === "published" ? "Published" : "Draft"}</StatusBadge>
                  <small>{menuLinks && p.slug && p.status === "published" ? menuWords(menuLinks(p.slug)) : LINK_PLACEMENTS.find(x => x.id === linkPlacement({ ...p, showInNav: !!p.showInNav }))?.short}{p.seoNoindex === true ? " · Hidden from search" : ""}</small>
                </span>
              </span>
            </button>
            <ActionMenu label={`More for ${p.title}`} actions={[
              ...(i > 0 ? [{ label: "Move up in menu", icon: <ArrowUp size={16} aria-hidden />, onSelect: () => move(p.id, -1) }] : []),
              ...(i < ordered.length - 1 ? [{ label: "Move down in menu", icon: <ArrowDown size={16} aria-hidden />, onSelect: () => move(p.id, 1) }] : []),
              { label: "Duplicate", icon: <Copy size={16} aria-hidden />, onSelect: () => open(duplicatePage(p, pages), true) },
              { label: "Delete", icon: <Trash2 size={16} aria-hidden />, tone: "danger", onSelect: () => remove(p) },
            ]} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A page as a small sheet of paper: its first picture, or a few lines of text. Decoration only. */
function PageGlyph({ image, lines, tint }: { image?: string; lines: number; tint: number }) {
  return (
    <span className="studio-pg-glyph" data-turn={tint % 4} aria-hidden="true">
      {image ? <img src={image} alt="" loading="lazy" /> : Array.from({ length: 2 + (lines % 4) }, (_, i) => <i key={i} />)}
    </span>
  );
}

/** Roughly how Google lists the page (it may rewrite titles and snippets). Mirrors what PageView sends:
 *  the search title in the shop's tab-title format and the description, else the start of the page text. */
export function SearchPreview({ url, title, description }: { url: string; title: string; description: string }) {
  const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
  return (
    <div className="studio-pg-google" aria-label="Search result preview">
      <span className="studio-pg-label">Search preview · approximate</span>
      <small>{url}</small>
      <strong>{cut(title, 60)}</strong>
      <p>{description ? cut(description, 160) : "Add a description or some page text."}</p>
    </div>
  );
}
