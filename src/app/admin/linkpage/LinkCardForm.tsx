// One card's settings, opened under its row (LinkPageEditor.tsx).
import { useEffect, useRef, useState } from "react";
import { ArrowUp, X } from "lucide-react";
import { LINK_WORDS, MAX_CARD_ITEMS, readLinkInput, type LinkCard } from "../../../shared/linkPage";
import { isLiveBook } from "../../features/site/liveBook";
import { isGiftCardProduct } from "../../features/site/promotions";
import { mediaRefOf, mainUrl } from "../studio/mediaLibrary";
import { plainAddress, linkedBook } from "../../features/site/links/linkCards";
import { smallPhotoUrl } from "../../features/site/photoSources";
import { GhostButton, SecondaryButton, SelectField, TextField } from "../riso/components";
import type { PickOption } from "../studio/pickers";
import { uploadErrorMessage, uploadMediaImage } from "../studio/mediaUpload";
import { dayWords, readDay, type LinkShop } from "./linkCardWords";

const ELSEWHERE = "elsewhere";
type Set = (patch: Partial<LinkCard>) => void;
/** Tells the page a box holds something it can't read, so Save waits for it. */
type Trouble = (box: string, bad: boolean) => void;

export function LinkCardForm({ card, shop, places, today, siteUrl, set, trouble, remove }: { card: LinkCard; shop: LinkShop; places: PickOption[]; today: string; siteUrl: string; set: Set; trouble: Trouble; remove: () => void }) {
  const book = linkedBook(card.to, shop.books);
  return (
    <div className="lkp-form">
      {(card.kind === "top" || card.kind === "link") && <Place card={card} places={places} siteUrl={siteUrl} set={set} trouble={trouble} />}
      <div className="lkp-full"><TextField label={card.kind === "products" || card.kind === "signup" ? "Heading" : "Words on it"} value={card.title} maxLength={LINK_WORDS.title} onChange={e => set({ title: e.target.value })}
        hint={card.title ? undefined : card.kind === "products" || card.kind === "signup" ? "Empty uses the words from your page editor." : book ? "Empty uses the book's title." : undefined} /></div>
      {card.kind !== "products" && <div className="lkp-full"><TextField label="A line under it" value={card.note} maxLength={LINK_WORDS.note} onChange={e => set({ note: e.target.value })} /></div>}
      {card.kind === "top" && <Picture card={card} cover={smallPhotoUrl(book?.photos?.[0], 480) || ""} set={set} />}
      {card.kind === "products" && <Books card={card} shop={shop} set={set} />}
      {card.kind === "top" && <div className="lkp-full"><TextField label="Button" value={card.button} maxLength={LINK_WORDS.button} placeholder="Open" onChange={e => set({ button: e.target.value })} /></div>}
      <Day label="First day (optional)" value={card.from} today={today} set={from => set({ from })} trouble={bad => trouble("from", bad)} />
      <Day label="Last day (optional)" value={card.until} today={today} set={until => set({ until })} trouble={bad => trouble("until", bad)} />
      <div className="lkp-full"><GhostButton size="sm" onClick={remove}>Take it off the page</GhostButton></div>
    </div>
  );
}

/** A day in the owner's words. A box, not the browser's calendar: that one drops a half-typed day without a word. */
function Day({ label, value, today, set, trouble }: { label: string; value: string; today: string; set: (day: string) => void; trouble: (bad: boolean) => void }) {
  const [typed, setTyped] = useState(dayWords(value));
  const [left, setLeft] = useState(false);
  const day = readDay(typed, today), bad = day === null;
  const told = useRef(trouble); told.current = trouble;
  useEffect(() => { told.current(bad); return () => told.current(false); }, [bad]);
  return (
    <TextField label={label} value={typed} placeholder="February 28, 2027" autoComplete="off" onFocus={() => setLeft(false)}
      onChange={e => { setTyped(e.target.value); const next = readDay(e.target.value, today); if (next !== null) set(next); }}
      onBlur={() => { setLeft(true); if (day) setTyped(dayWords(day)); }}
      error={bad && left ? "Write it like February 28, 2027." : undefined} />
  );
}

function Place({ card, places, siteUrl, set, trouble }: { card: LinkCard; places: PickOption[]; siteUrl: string; set: Set; trouble: Trouble }) {
  const listed = places.some(o => o.value === card.to);
  const [typing, setTyping] = useState(!!card.to && !listed);
  const [typed, setTyped] = useState(listed ? "" : card.to.replace(/^mailto:/i, ""));
  const [left, setLeft] = useState(false);
  const bad = typing && !!typed.trim() && !readLinkInput(typed, siteUrl);
  const told = useRef(trouble); told.current = trouble;
  useEffect(() => { told.current("to", bad); return () => told.current("to", false); }, [bad]);
  const groups = [...new Set(places.map(o => o.group))];
  return <>
    <div className="lkp-full">
      <SelectField label="What it opens" value={typing ? ELSEWHERE : listed ? card.to : ""} onChange={e => {
        const to = e.target.value;
        setTyping(to === ELSEWHERE);
        set({ to: to === ELSEWHERE ? readLinkInput(typed, siteUrl) : to });
      }}>
        <option value="" disabled>Choose…</option>
        <option value={ELSEWHERE}>Another website or an email address</option>
        {groups.map(group => <optgroup key={group} label={group}>{places.filter(o => o.group === group).map(o => <option key={o.id} value={o.value}>{o.label}</option>)}</optgroup>)}
      </SelectField>
    </div>
    {typing && <div className="lkp-full">
      <TextField label="Address" value={typed} placeholder="example.com or name@example.com" inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck={false}
        onFocus={() => setLeft(false)} onBlur={() => setLeft(true)} onChange={e => { setTyped(e.target.value); set({ to: readLinkInput(e.target.value, siteUrl) }); }}
        error={bad && left ? "That doesn't look like a web or email address." : undefined}
        hint={card.to && !card.title ? `Empty words show as ${plainAddress(card.to) || card.to}.` : undefined} />
    </div>}
  </>;
}

function Picture({ card, cover, set }: { card: LinkCard; cover: string; set: Set }) {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const shown = card.photo || cover;
  const upload = async (picked: File | undefined) => {
    if (!picked) return;
    setBusy(true); setError("");
    try { const item = await uploadMediaImage(picked); set({ photo: mainUrl(item), photoMedia: mediaRefOf(item) }); }
    catch (err) { console.error("Link page picture:", err); setError(uploadErrorMessage(err)); }
    finally { setBusy(false); }
  };
  return (
    <div className="lkp-full lkp-picture">
      {shown ? <img src={shown} alt="" /> : <span aria-hidden="true" />}
      <div>
        <span className="rp-label">Picture</span>
        <span className="lkp-acts">
          <SecondaryButton size="sm" busy={busy} onClick={() => file.current?.click()}>{busy ? "Adding…" : shown ? "Change it" : "Add one"}</SecondaryButton>
          {card.photo && <GhostButton size="sm" onClick={() => set({ photo: "", photoMedia: null })}>{cover ? "Use the book's cover" : "Remove it"}</GhostButton>}
        </span>
        {error && <span role="alert" className="rp-error-text">{error}</span>}
        <input ref={file} type="file" accept="image/*" hidden aria-label="Picture file" onChange={e => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
    </div>
  );
}

function Books({ card, shop, set }: { card: LinkCard; shop: LinkShop; set: Set }) {
  const [own, setOwn] = useState(card.items.length > 0);
  const kept = useRef(card.items);
  if (card.items.length) kept.current = card.items;
  const live = shop.books.filter(b => isLiveBook(b) && !isGiftCardProduct(b));
  const titleOf = (id: string) => shop.books.find(b => b.id === id)?.title || "A book that is gone";
  return (
    <div className="lkp-full lkp-books">
      <SelectField label="Which books" value={own ? "own" : "newest"} onChange={e => { const pick = e.target.value === "own"; setOwn(pick); set({ items: pick ? kept.current : [] }); }}>
        <option value="newest">Your four newest</option>
        <option value="own">Ones I pick</option>
      </SelectField>
      {own && card.items.length > 0 && <ul>{card.items.map((id, i) => (
        <li key={id}><span>{titleOf(id)}</span>
          <button type="button" className="lkp-icon" disabled={!i} aria-label={`Move ${titleOf(id)} up`} onClick={() => { const next = [...card.items]; [next[i - 1], next[i]] = [next[i], next[i - 1]]; set({ items: next }); }}><ArrowUp size={16} aria-hidden /></button>
          <button type="button" className="lkp-icon" aria-label={`Remove ${titleOf(id)}`} onClick={() => { kept.current = []; set({ items: card.items.filter(x => x !== id) }); }}><X size={16} aria-hidden /></button>
        </li>))}</ul>}
      {own && card.items.length < MAX_CARD_ITEMS && (
        <SelectField label="Add a book" value="" hint={card.items.length ? "A sold-out book is left out until it's back." : "Until you add one, your four newest show."} onChange={e => set({ items: [...card.items, e.target.value] })}>
          <option value="" disabled>Choose…</option>
          {live.filter(b => !card.items.includes(b.id)).map(b => <option key={b.id} value={b.id}>{b.title || "No title yet"}</option>)}
        </SelectField>
      )}
    </div>
  );
}
