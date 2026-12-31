// Promote › Link page: the page behind the link in the Instagram bio (/links), plan of 30 December 2026. The owner picks
// what is on it and in what order, and sees it in a phone as they go; titles, prices and stock come from the shop.
// Rules: shared/linkPage.ts. The page itself: features/site/links/LinkPage.tsx. Saved by adminApi.saveLinkPage.
import "../look/linkpage.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Copy, ExternalLink, EyeOff, Plus, Smartphone } from "lucide-react";
import toast from "react-hot-toast";
import { EASY_LINK_CARDS, LINK_CARD_KINDS, LINK_PATH, MAX_LINK_CARDS, cleanLinkPage, movedCard, newLinkCard, starterLinkPage, type LinkCard, type LinkCardKind, type LinkPage } from "../../../shared/linkPage";
import { shopDate } from "../../../shared/preorder";
import { newestFirst } from "../../features/site/loadCatalog";
import { adminApi } from "../api";
import { copyText } from "../clipboard";
import { SEARCH_CONSOLE_PROPERTY } from "../googleIndex";
import { mediaApi } from "../mediaApi";
import { getOrdersCached } from "../ordersCache";
import { plainError } from "../plainError";
import { MarkChip } from "../riso/bento";
import { ActionMenu, Dialog, ErrorState, LoadingState, PrimaryButton, SaveBar, SecondaryButton } from "../riso/components";
import { useSettingsDirty } from "../settingsDirty";
import { allUrls, mediaRefOf } from "../studio/mediaLibrary";
import { buildPreviewState } from "../studio/studioWorkflow";
import { InstagramSteps } from "./InstagramSteps";
import { LinkCardForm } from "./LinkCardForm";
import { LINK_KINDS, ONLY_ONE, cardName, cardNote, linkPlaces } from "./linkCardWords";
import { LinkNumbers } from "./LinkNumbers";
import { linkResults, type LinkCounts } from "./linkPageResults";
import { LinkPhone } from "./LinkPhone";

const SITE = SEARCH_CONSOLE_PROPERTY.replace("sc-domain:", "https://");
const ADDRESS = `${SITE}${LINK_PATH}`;
const NARROW = "(max-width: 900px)";
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** On a phone the list comes first and a button opens the preview, so the page inside it isn't loaded until asked for. */
function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(() => window.matchMedia?.(NARROW).matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.(NARROW);
    if (!query) return;
    const on = () => setNarrow(query.matches);
    query.addEventListener("change", on);
    return () => query.removeEventListener("change", on);
  }, []);
  return narrow;
}

/** The first page, filled in from the shop. Its poster gets its smaller sizes when the media library has them. */
async function starter(pages: any[]): Promise<LinkPage> {
  const page = starterLinkPage(pages), poster = page.cards.find(c => c.photo);
  if (poster) {
    const item = (await mediaApi.list().catch(() => [])).find(i => allUrls(i).includes(poster.photo));
    if (item) poster.photoMedia = mediaRefOf(item);
  }
  return cleanLinkPage(page);
}

export function LinkPageEditor({ settings, loading, onSaved }: { settings: any; loading: boolean; onSaved: (page: LinkPage) => void }) {
  const [shop, setShop] = useState<{ books: any[]; pages: any[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState<LinkPage | null>(null);
  const [draft, setDraft] = useState<LinkPage | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"add" | "instagram" | "preview" | null>(null);
  const [saving, setSaving] = useState(false);
  /** Boxes holding something that can't be read, by card and box. */
  const [bad, setBad] = useState<Record<string, boolean>>({});
  /** Counts Discard, so the open form starts again from the saved words. */
  const [round, setRound] = useState(0);
  const [counts, setCounts] = useState<LinkCounts | "failed" | null>(null);
  const [orders, setOrders] = useState<any[] | null>(null);
  const narrow = useNarrow();
  const list = useRef<HTMLUListElement>(null);

  const load = async () => {
    setFailed(false);
    try {
      if (!settings) throw new Error("The shop's settings didn't load.");
      const [books, pages] = await Promise.all([adminApi.getAllBooks({ includePrivate: false }), adminApi.getPages()]);
      const page = settings.linkPage ? cleanLinkPage(settings.linkPage) : await starter(pages);
      setShop({ books: newestFirst(books as any[]), pages });
      setSaved(page);
      setDraft(page);
    } catch (err) { console.error("Link page:", err); setFailed(true); }
  };
  useEffect(() => { if (!loading) void load(); }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  // Only for a page that is on; the list never waits for them.
  const isOn = saved?.on === true;
  useEffect(() => {
    if (!isOn) return;
    let here = true;
    void Promise.all([adminApi.linkPageCounts().catch(() => "failed" as const), getOrdersCached().catch(() => null)]).then(([c, o]) => { if (here) { setOrders(o); setCounts(c); } });
    return () => { here = false; };
  }, [isOn]);

  const dirty = !!saved && !!draft && !same(draft, saved);
  useSettingsDirty("linkPage", dirty);
  const categories = settings?.design?.categories;
  const site = useMemo(() => ({ books: shop?.books || [], pages: shop?.pages || [], categories: categories || [] }), [shop, categories]);
  const places = useMemo(() => linkPlaces(site), [site]);
  const state = useMemo(() => (shop && draft ? buildPreviewState({ ...settings, linkPage: { ...draft, on: true } }, settings?.design || {}, shop.pages, shop.books) : null), [shop, draft, settings]);
  const results = useMemo(() => (counts && counts !== "failed" && saved ? linkResults(counts, orders, saved) : null), [counts, orders, saved]);

  if (failed) return <ErrorState title="Your link page couldn't be loaded" description="It still works for anyone who opens it. Check your connection, then try again." onRetry={settings ? () => void load() : () => window.location.reload()} />;
  if (!shop || !draft || !saved || !state) return <LoadingState label="Opening your link page…" />;

  const today = shopDate();
  const setCards = (cards: LinkCard[]) => setDraft({ ...draft, cards });
  const setCard = (id: string, patch: Partial<LinkCard>) => setDraft(d => d && { ...d, cards: d.cards.map(c => (c.id === id ? { ...c, ...patch } : c)) });
  const save = async (next: LinkPage, done: string): Promise<boolean> => {
    const stuck = Object.keys(bad).find(box => bad[box]);
    if (stuck) { setOpen(stuck.split(" ")[0]); toast.error("One box can't be read yet. It's marked in the card that just opened."); return false; }
    setSaving(true);
    try {
      const kept = await adminApi.saveLinkPage(next);
      setSaved(kept); setDraft(kept); onSaved(kept);
      toast.success(done);
      return true;
    } catch (err) { console.error("Link page save:", err); toast.error(plainError(err, "That didn't save. Your changes are still on screen")); return false; }
    finally { setSaving(false); }
  };
  const add = (kind: LinkCardKind) => {
    // Never an id this page had before: a removed card's taps and sales stay with it (linkPageResults).
    const card = newLinkCard(kind, [], { id: `${kind}-${Date.now().toString(36)}` });
    setCards(kind === "top" ? [card, ...draft.cards] : [...draft.cards, card]);
    setOpen(card.id);
    setSheet(null);
    setTimeout(() => list.current?.querySelector(`[data-id="${card.id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 60);
  };
  const move = (id: string, by: -1 | 1) => {
    setCards(movedCard(draft.cards, id, by));
    // The row moves away under the finger: keep the keyboard on the same arrow, or the other one at an end.
    requestAnimationFrame(() => {
      const arrows = list.current?.querySelectorAll<HTMLButtonElement>(`[data-id="${id}"] .lkp-move button`), want = arrows?.[by < 0 ? 0 : 1];
      (want?.disabled ? arrows?.[by < 0 ? 1 : 0] : want)?.focus();
    });
  };
  const choices = LINK_CARD_KINDS.filter(k => !(ONLY_ONE.includes(k) && draft.cards.some(c => c.kind === k)));
  const nameOf = (id: string, book: string) => {
    if (book) return shop.books.find(b => b.id === book)?.title || "A book that is gone";
    const card = saved.cards.find(c => c.id === id);
    return card ? cardName(card, places) : "No longer on your page";
  };

  return (
    <div className="lkp">
      {isOn && counts === "failed" && <p className="lkp-quiet">Your visits and taps couldn't be loaded just now.</p>}
      {isOn && results && <LinkNumbers results={results} ordersRead={!!orders} nameOf={nameOf} />}
      <div className="lkp-grid">
        <div className="lkp-side">
          <section className="lkp-tile lkp-link" data-tint={isOn ? "mint" : "apricot"} aria-labelledby="lkp-link">
            <div>
              <h2 id="lkp-link">{isOn ? "Your link" : "Your page is off"}</h2>
              <p>{isOn ? ADDRESS.replace("https://", "") : "It's filled in from your shop. Look it over, then turn it on."}</p>
            </div>
            <span className="lkp-acts">
              {isOn
                ? <PrimaryButton icon={<Copy size={16} aria-hidden />} onClick={() => { void copyText(ADDRESS, "Link"); }}>Copy link</PrimaryButton>
                : <PrimaryButton busy={saving} onClick={() => { void save({ ...draft, on: true }, "Your link page is on").then(ok => { if (ok) setSheet("instagram"); }); }}>Turn it on</PrimaryButton>}
              <ActionMenu label="More for your link page" actions={[
                { label: "Add it to Instagram", icon: <Smartphone size={16} aria-hidden />, onSelect: () => setSheet("instagram") },
                ...(isOn ? [
                  { label: "Open the page", icon: <ExternalLink size={16} aria-hidden />, onSelect: () => { window.open(ADDRESS, "_blank", "noopener"); } },
                  { label: "Turn it off", icon: <EyeOff size={16} aria-hidden />, onSelect: () => { void save({ ...draft, on: false }, "Your link page is off. The link opens your home page."); } },
                ] : []),
              ]} />
            </span>
          </section>
          {narrow && <SecondaryButton className="lkp-see" icon={<Smartphone size={16} aria-hidden />} onClick={() => setSheet("preview")}>See the page</SecondaryButton>}
          <section className="lkp-tile" aria-labelledby="lkp-list">
            <header>
              <h2 id="lkp-list">On your page</h2>
              {draft.cards.length < MAX_LINK_CARDS && <SecondaryButton size="sm" icon={<Plus size={15} aria-hidden />} onClick={() => setSheet("add")}>Add something</SecondaryButton>}
            </header>
            {draft.cards.length ? (
              <ul className="lkp-list" ref={list}>
                {draft.cards.map((card, i) => {
                  const name = cardName(card, places), note = cardNote(card, site, places, today), isOpen = open === card.id;
                  return (
                    <li key={card.id} data-id={card.id} data-off={card.off || undefined}>
                      <div className="lkp-row">
                        <span className="lkp-move">
                          <button type="button" disabled={!i} aria-label={`Move ${name} up`} onClick={() => move(card.id, -1)}><ArrowUp size={16} aria-hidden /></button>
                          <button type="button" disabled={i === draft.cards.length - 1} aria-label={`Move ${name} down`} onClick={() => move(card.id, 1)}><ArrowDown size={16} aria-hidden /></button>
                        </span>
                        <button type="button" className="lkp-open" aria-expanded={isOpen} aria-controls={`lkp-${card.id}`} onClick={() => setOpen(isOpen ? null : card.id)}>
                          <MarkChip mark={LINK_KINDS[card.kind]} size={19} />
                          <span><b>{name}</b><em data-problem={note.problem || undefined}>{note.text}</em></span>
                          <ChevronDown size={18} aria-hidden />
                        </button>
                        <button type="button" role="switch" aria-checked={!card.off} aria-label={`Show ${name}`} className="rp-toggle-track" onClick={() => setCard(card.id, { off: !card.off })} />
                      </div>
                      {/* A form with a box that can't be read stays, closed, so what was typed isn't lost. */}
                      <div id={`lkp-${card.id}`} hidden={!isOpen}>
                        {(isOpen || Object.keys(bad).some(box => bad[box] && box.startsWith(`${card.id} `))) && <LinkCardForm key={round} card={card} shop={site} places={places} today={today} siteUrl={SITE} set={patch => setCard(card.id, patch)}
                          trouble={(box, is) => setBad(b => (!!b[`${card.id} ${box}`] === is ? b : { ...b, [`${card.id} ${box}`]: is }))}
                          remove={() => { setCards(draft.cards.filter(c => c.id !== card.id)); setOpen(null); }} />}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="lkp-quiet">Nothing yet. People who open it see a link to your shop.</p>}
            {draft.cards.filter(c => !c.off).length > EASY_LINK_CARDS + 1 && <p className="lkp-quiet">Short pages get more taps. Six or seven things is plenty.</p>}
          </section>
          <SaveBar dirty={dirty} saving={saving} onDiscard={() => { setDraft(saved); setRound(r => r + 1); if (!saved.cards.some(c => c.id === open)) setOpen(null); }} onSave={() => { void save(draft, isOn ? "Saved. It's on your page now." : "Saved. Your page is still off."); }} />
        </div>
        {!narrow && <div className="lkp-look"><LinkPhone state={state} look={open} /></div>}
      </div>

      <Dialog open={sheet === "add"} onClose={() => setSheet(null)} title="Add something">
        <ul className="lkp-kinds">
          {choices.map(kind => <li key={kind}><button type="button" onClick={() => add(kind)}><MarkChip mark={LINK_KINDS[kind]} size={19} /><span><b>{LINK_KINDS[kind].name}</b><em>{LINK_KINDS[kind].about}</em></span></button></li>)}
        </ul>
      </Dialog>
      <Dialog open={sheet === "preview" && narrow} onClose={() => setSheet(null)} title="Your page"><LinkPhone state={state} look={open} /></Dialog>
      <InstagramSteps open={sheet === "instagram"} onClose={() => setSheet(null)} address={ADDRESS} isOn={isOn} />
    </div>
  );
}
