// The link page (the link in the Instagram bio): see it, change it, and what people tapped. Read, checked and saved by
// linkpage/useLinkPage, as on a computer; the picture of it is the real page (linkpage/LinkPhone).
import { useRef, useState } from "react";
import { EASY_LINK_CARDS, LINK_CARD_KINDS, LINK_WORDS, MAX_CARD_ITEMS, MAX_LINK_CARDS, movedCard, newLinkCard, readLinkInput, type LinkCard, type LinkCardKind } from "../../../shared/linkPage";
import { shopDate } from "../../../shared/preorder";
import { isLiveBook } from "../../features/site/liveBook";
import { linkedBook } from "../../features/site/links/linkCards";
import { smallPhotoUrl } from "../../features/site/photoSources";
import { isGiftCardProduct } from "../../features/site/promotions";
import { LinkPhone } from "../linkpage/LinkPhone";
import { LINK_KINDS, ONLY_ONE, cardName, cardNote } from "../linkpage/linkCardWords";
import { ADDRESS, SITE, useLinkPage } from "../linkpage/useLinkPage";
import { useSettingsDirty } from "../settingsDirty";
import { mainUrl, mediaRefOf } from "../studio/mediaLibrary";
import { uploadErrorMessage, uploadMediaImage } from "../studio/mediaUpload";
import { Btn, Chips, Failed, Fields, InSheet, List, Nums, PageTop, Pic, Round, Row, Say, Screen, Sure, Toggle, Waiting, usePh, type Values } from "./kit";
import { Ic, type IconName } from "./icons";
import { Meters } from "./Chart";
import { pickMany } from "./pickers";
import { coverOf } from "./BooksScreen";
import { cad0, many } from "./orderWork";

const ICON: Record<LinkCardKind, IconName> = { top: "image", products: "books", signup: "mail", link: "link" };
const short = ADDRESS.replace("https://", "");

export function LinkPageScreen() {
  const ph = usePh(), a = ph.admin, today = shopDate();
  const L = useLinkPage({ settings: a.settings, loading: a.settingsLoading, onSaved: a.linkPageSaved, say: { done: (t) => ph.toast(t), failed: (t) => ph.toast(t, { bad: true }) } }), { draft, saved, isOn, dirty, saving } = L;
  const [view, setView] = useState<"see" | "change" | "numbers">("see");
  useSettingsDirty("phone-link-page", dirty && !saving);
  if (L.failed) return <Screen top={<PageTop title="Link page" />}><Failed what="Your link page" retry={() => { void L.load(); }} /></Screen>;
  if (!draft || !saved || !L.state) return <Screen top={<PageTop title="Link page" />}><Waiting label="Opening your link page" /></Screen>;
  const copy = async () => { try { await navigator.clipboard.writeText(ADDRESS); ph.toast("Link copied"); } catch { ph.toast(`It's ${short}`); } };
  const share = async () => { if (navigator.share) { try { await navigator.share({ url: ADDRESS }); } catch { /* closed again */ } } else await copy(); };
  const insta = () => ph.openSheet({ title: "Put it on Instagram", node: <InSheet foot={<Btn k full icon="copy" onClick={() => { void copy(); }}>Copy the link</Btn>}>
    <ol className="walk"><li>Copy your link with the button below.</li><li>In Instagram, open your profile and tap <b>Edit profile</b>, then <b>Links</b>.</li><li>Tap <b>Add external link</b>, or <b>Add link</b> on Android. Paste it and give it a title.</li><li>Tap <b>Done</b>, then try the link once from your profile.</li></ol>
    {!isOn && <Say>Your page is still off, so for now the link opens your home page.</Say>}
  </InSheet> });
  const turnOn = async () => { if (await L.save({ ...draft, on: true }, "Your link page is on")) insta(); };
  const more = () => ph.openSheet({ title: "Link page", node: <InSheet><List>
    <Row lo icon="phone" t="Put it on Instagram" onClick={() => ph.closeSheet(insta)} />
    {isOn && <Row lo icon="globe" t="Open the page" href={ADDRESS} />}
    {isOn && <Row lo bad icon="x" t="Turn it off" next={false} onClick={() => ph.setSheet({ title: "Turn the page off?", node: <Sure yes="Turn it off" text="The link in your bio opens your home page instead. What's on the page stays as it is." run={async () => { if (await L.save({ ...draft, on: false }, "Off. The link opens your home page")) ph.closeSheet(); }} /> })} />}
  </List></InSheet> });
  const setCards = (cards: LinkCard[]) => L.setDraft({ ...draft, cards });
  const edit = (card: LinkCard, fresh = false) => ph.openSheet({ title: fresh ? `Add: ${LINK_KINDS[card.kind].name}` : cardName(card, L.places), node: <CardForm card={card} L={L} fresh={fresh} remove={() => ph.closeSheet(() => { setCards(draft.cards.filter((c) => c.id !== card.id)); ph.toast("Taken off", { label: "Put it back", run: () => L.setDraft((d) => d && (d.cards.some((c) => c.id === card.id) ? d : { ...d, cards: draft.cards })) }); })}
    done={(next) => ph.closeSheet(() => setCards(fresh ? (next.kind === "top" ? [next, ...draft.cards] : [...draft.cards, next]) : draft.cards.map((c) => (c.id === next.id ? next : c))))} /> });
  // Never an id this page had before: a removed card's taps and sales stay with it (linkPageResults).
  const add = () => ph.openSheet({ title: "Add something", node: <InSheet><List>{LINK_CARD_KINDS.filter((k) => !(ONLY_ONE.includes(k) && draft.cards.some((c) => c.kind === k))).map((k) => <Row key={k} icon={ICON[k]} wrap t={LINK_KINDS[k].name} d={LINK_KINDS[k].about} onClick={() => ph.closeSheet(() => edit(newLinkCard(k, [], { id: `${k}-${Date.now().toString(36)}` }), true))} />)}</List></InSheet> });
  const r = L.results;
  return (
    <Screen top={<PageTop title="Link page" right={<Round n="dots" label="More for your link page" onClick={more} />} />} foot={
      dirty ? <><Btn disabled={saving} onClick={() => L.setDraft(saved)}>Put back</Btn><Btn k w busy={saving} disabled={!ph.online} onClick={() => { void L.save(draft, isOn ? "Saved. It's on your page" : "Saved. Your page is still off"); }}>Save</Btn></>
        : view === "change" ? <Btn k w icon="plus" disabled={draft.cards.length >= MAX_LINK_CARDS} onClick={add}>Add something</Btn>
        : isOn ? <><Btn icon="copy" onClick={() => { void copy(); }}>Copy</Btn><Btn k w icon="send" onClick={() => { void share(); }}>Share</Btn></> : <Btn k w busy={saving} disabled={!ph.online} onClick={() => { void turnOn(); }}>Turn it on</Btn>}>
      <Chips label="Link page" value={view} onChange={setView} items={[["see", "See it"], ["change", "Change it"], ...(isOn ? [["numbers", "Numbers"] as ["numbers", string]] : [])]} />
      {!isOn && <Say tone="hot" icon="eye">Your page is off. It's filled in from your shop, so look it over, then turn it on.</Say>}
      {view === "see" ? <div className="linkpage"><LinkPhone state={L.state} look={null} /></div> : view === "change" ? <>
        {draft.cards.length ? <List>{draft.cards.map((c, i) => { const name = cardName(c, L.places), note = cardNote(c, L.site, L.places, today); return (
          <div className={c.off ? "row cnt dim" : "row cnt"} key={c.id}><Ic n={ICON[c.kind]} /><button type="button" className="m" onClick={() => edit(c)}><span className="t">{name}</span><span className={note.problem && !c.off ? "d warn" : "d"}>{c.off ? "Hidden" : note.text}</span></button>
            <span className="adj"><Round n="up" label={`Move ${name} up`} disabled={!i} onClick={() => setCards(movedCard(draft.cards, c.id, -1))} /><Round n="down" label={`Move ${name} down`} disabled={i === draft.cards.length - 1} onClick={() => setCards(movedCard(draft.cards, c.id, 1))} /></span></div>); })}</List> : <p className="quiet">Nothing yet. People who open it see a link to your shop.</p>}
        {draft.cards.filter((c) => !c.off).length > EASY_LINK_CARDS + 1 && <p className="quiet">Short pages get more taps. Six or seven things is plenty.</p>}
      </> : L.counts === "failed" ? <p className="quiet">Your visits and taps didn't load just now.</p> : !r ? <Waiting label="Counting" /> : !r.visits && !r.taps && !r.orders ? <p className="quiet">Once people open your page, visits, taps and sales show here.</p> : <>
        <Nums items={[[r.visits.toLocaleString("en-CA"), "visits in 4 weeks"], [r.taps.toLocaleString("en-CA"), "taps"], [L.ordersRead ? cad0(r.sold) : "None", "in sales"]]} />
        {r.lines.length > 0 && <Meters rows={r.lines.map((l) => ({ t: L.nameOf(l.id, l.book), n: l.taps, end: many(l.taps, "tap"), d: l.sold > 0 ? `${cad0(l.sold)} in sales` : undefined }))} />}
        <p className="quiet">Visits and taps count everyone. Sales only count people who accept your cookie notice, so the real figure is a little higher.</p>
      </>}
    </Screen>
  );
}

const AWAY = "elsewhere";
function CardForm({ card, L, fresh, done, remove }: { card: LinkCard; L: ReturnType<typeof useLinkPage>; fresh: boolean; done: (c: LinkCard) => void; remove: () => void }) {
  const ph = usePh(), listed = L.places.some((o) => o.value === card.to), file = useRef<HTMLInputElement>(null);
  const [v, setV] = useState<Values>({ to: !card.to ? "" : listed ? card.to : AWAY, typed: listed ? "" : card.to.replace(/^mailto:/i, ""), title: card.title, note: card.note, button: card.button, from: card.from, until: card.until, show: card.off ? "" : "1", which: card.items.length ? "own" : "newest" });
  const items = card.items, [pic, setPic] = useState({ photo: card.photo, photoMedia: card.photoMedia }), [busy, setBusy] = useState(false), [wrong, setWrong] = useState<Record<string, string>>({});
  const goes = card.kind === "top" || card.kind === "link", to = v.to === AWAY ? readLinkInput(v.typed, SITE) : v.to, book = linkedBook(to, L.site.books), cover = smallPhotoUrl(book?.photos?.[0], 480) || "", plain = card.kind === "products" || card.kind === "signup";
  const upload = async (f?: File) => { if (!f) return; setBusy(true); try { const item = await uploadMediaImage(f); setPic({ photo: mainUrl(item), photoMedia: mediaRefOf(item) }); } catch (e) { ph.toast(uploadErrorMessage(e), { bad: true }); } finally { setBusy(false); } };
  const use = () => {
    const w: Record<string, string> = { ...(goes && !v.to && { to: "Choose what it opens." }), ...(goes && v.to === AWAY && !to && { typed: "That doesn't look like a web or email address." }), ...(v.from && v.until && v.until < v.from && { until: "This is before the first day." }) };
    setWrong(w); if (Object.keys(w).length) return;
    done({ ...card, to, title: v.title.trim(), note: v.note.trim(), button: v.button.trim(), from: v.from, until: v.until, off: v.show !== "1", items: v.which === "own" ? items : [], ...pic });
  };
  const live = L.site.books.filter((b) => isLiveBook(b) && !isGiftCardProduct(b));
  const choose = () => pickMany(ph, { title: `Which books, up to ${MAX_CARD_ITEMS}`, start: items, items: live.map((b) => ({ id: b.id, t: b.title || "No title yet", pic: <Pic c="th" src={coverOf(b, 160)} name={b.title} /> })), onDone: (ids) => { const next = ids.slice(0, MAX_CARD_ITEMS); ph.openSheet({ title: LINK_KINDS[card.kind].name, node: <CardForm card={{ ...card, title: v.title, from: v.from, until: v.until, off: v.show !== "1", items: next }} L={L} fresh={fresh} done={done} remove={remove} /> }); } });
  return (
    <InSheet foot={<>{!fresh && <Btn onClick={remove}>Take it off</Btn>}<Btn k w busy={busy} onClick={use}>{fresh ? "Add it" : "Use this"}</Btn></>}>
      <Fields first={goes} v={v} wrong={wrong} set={(k, x) => { setWrong({}); setV((s) => ({ ...s, [k]: x })); }} fields={[
        goes && { id: "to", label: "What it opens", kind: "pick", options: [["", "Choose"], [AWAY, "Another website or an email"], ...L.places.map((o) => [o.value, o.label] as [string, string])] },
        goes && v.to === AWAY && { id: "typed", label: "Address", kind: "url", placeholder: "example.com or name@example.com" },
        { id: "title", label: plain ? "Heading" : "Words on it", max: LINK_WORDS.title, hint: v.title ? undefined : plain ? "Empty uses the words from your page editor." : book ? "Empty uses the book's title." : undefined },
        card.kind !== "products" && { id: "note", label: "A line under it", max: LINK_WORDS.note },
        card.kind === "products" && { id: "which", label: "Which books", kind: "pick", options: [["newest", "Your four newest"], ["own", "Ones I pick"]] },
      ]} />
      {card.kind === "products" && v.which === "own" && <List><Row icon="books" t={items.length ? `${many(items.length, "book")} picked` : "Pick them"} d={items.map((id) => L.site.books.find((b) => b.id === id)?.title || "A book that is gone").join(", ") || "Until then, your four newest show"} onClick={choose} /></List>}
      {card.kind === "top" && <div className="picky">{pic.photo || cover ? <img src={pic.photo || cover} alt="" /> : <span aria-hidden="true" />}<div><Btn s busy={busy} onClick={() => file.current?.click()}>{pic.photo || cover ? "Change the picture" : "Add a picture"}</Btn>{pic.photo && <Btn s soft onClick={() => setPic({ photo: "", photoMedia: null })}>{cover ? "Use the cover" : "Take it off"}</Btn>}</div><input ref={file} type="file" accept="image/*" hidden aria-label="Picture file" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} /></div>}
      <Fields v={v} wrong={wrong} set={(k, x) => { setWrong({}); setV((s) => ({ ...s, [k]: x })); }} fields={[card.kind === "top" && { id: "button", label: "Button", max: LINK_WORDS.button, placeholder: "Open" }, { id: "from", label: "First day, if it has one", kind: "date" }, { id: "until", label: "Last day, if it has one", kind: "date" }]} />
      <List><Toggle t="Show it" on={v.show === "1"} onChange={(on) => setV((s) => ({ ...s, show: on ? "1" : "" }))} /></List>
    </InSheet>
  );
}
