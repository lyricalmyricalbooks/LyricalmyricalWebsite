// The parts of a book that are lists: its photos, editions, extras and sets, where it is filed, how Google shows it, and the
// shop's own questions. They change the same book as BookEdit.tsx, which saves it.
import { useState } from "react";
import { adminApi } from "../api";
import { askAi, bookAiInput, DESCRIBE_AT_ONCE, photoAiUrl, runPool } from "../aiWriter";
import { addCategory, storeDownload } from "../bookSave";
import { addedPhoto, copyEdition, giftAmount, makeCover, MAX_BOOK_PHOTOS, newEdition, turnPhoto } from "../bookEditorState";
import { useBookListing } from "../bookListing";
import { uploadBookPhoto } from "../bookPhotoUpload";
import { BOOK_VIDEO_ACCEPT, MAX_BOOK_VIDEOS, uploadBookVideo, videoProblem } from "../bookVideoUpload";
import { googleAnalyticsApi } from "../googleAnalytics";
import { summarizeSubmitAnswer } from "../googleIndex";
import { mediaApi } from "../mediaApi";
import { bookPhotoSizes, mainUrl } from "../studio/mediaLibrary";
import { ADD_ON_PRESETS, MAX_ADD_ONS, MAX_BUNDLE_PARTS, bundleAvailable, bundlePartProblem, isBoxSet, isGiftCardProduct, newAddOn } from "../productExtras";
import { autoBookSeo, bookCreators } from "../../lib/bookSeo";
import { isVideoItem } from "../../features/site/bookVideo";
import { CATEGORIES } from "../../features/site/constants";
import { MAX_FIELD_VALUE, type BookFieldDef } from "../../features/site/bookFields";
import { normalizeCategories, parentOf } from "../../features/site/navItems";
import { describedAlt } from "../../features/site/photoAlt";
import { framingStyle, photoAdjust, photoFraming } from "../../features/site/photoFraming";
import { PhotoToneDefs } from "../../features/site/PhotoToneDefs";
import { smallPhotoUrl } from "../../features/site/photoSources";
import { isHiddenPhoto, shownPhotos } from "../../features/site/shownPhotos.mjs";
import { Btn, Fields, Form, InSheet, List, Pic, Row, Say, Sec, Sure, Toggle, usePh, type Values } from "./kit";
import { digits, FileRow, PartFields, WeightRow, type PartProps } from "./bookPart";
import { pickMany, pickOne } from "./pickers";
import { coverOf } from "./BooksScreen";
import { many } from "./orderWork";
import { Stepper } from "./Stepper";
import { useLoad } from "./useLoad";

const money = (n: unknown) => `CA$${(Number(n) || 0).toFixed(2).replace(/\.00$/, "")}`;
const swap = <T,>(list: T[], i: number, by: number) => { const n = [...list]; [n[i + by], n[i]] = [n[i], n[i + by]]; return n; };

/* ── Photos and videos ─────────────────────────────────────────────── */

export function Photos({ f, put, wait, whole }: PartProps) {
  const ph = usePh(), photos: any[] = f.photos, cover = photos.findIndex((p) => !isHiddenPhoto(p)), shown = shownPhotos(photos).length, room = MAX_BOOK_PHOTOS - photos.length, videos = photos.filter(isVideoItem).length;
  const change = (fn: (p: any[]) => any[]) => put((b: any) => ({ ...b, photos: fn(b.photos) }));
  const bare = photos.filter((p) => !isVideoItem(p) && !describedAlt(p.altText));
  const add = async (list: FileList | null, video: boolean) => {
    const all = Array.from(list || []), fits = all.slice(0, video ? Math.min(MAX_BOOK_VIDEOS - videos, room) : room), failed: string[] = []; if (!all.length) return;
    if (!fits.length) { ph.toast(video ? `A book can have ${MAX_BOOK_VIDEOS} videos` : `A book can have ${MAX_BOOK_PHOTOS} photos`, { bad: true }); return; }
    try {
      for (const [i, file] of fits.entries()) {
        const n = fits.length > 1 ? ` ${i + 1} of ${fits.length}` : ""; wait(`Putting it up${n}`);
        const no = video ? videoProblem(file) : ""; if (no) { failed.push(no); continue; }
        try { const up = video ? await uploadBookVideo(file, (share) => wait(`Putting it up${n}, ${Math.round(share * 100)}%`)) : await uploadBookPhoto(file); change((p) => [...p, addedPhoto(up, file.name)]); } catch { failed.push(`${file.name} didn't go up.`); }
      }
    } finally { wait(""); }
    ph.toast(failed.length ? failed.join(" ") : all.length > fits.length ? `Added ${fits.length}. There was no room for the rest` : "Added. Save to show it", { bad: failed.length > 0 });
  };
  /** The assistant looks at a photo and says what is in it. */
  const describe = async (p: any) => { const out = await askAi("photoAlt", { ...bookAiInput(f), imageUrl: photoAiUrl(p), photoNumber: photos.findIndex((x) => x.id === p.id) + 1 }); change((l) => l.map((x) => (x.id === p.id ? { ...x, altText: out.alt } : x))); };
  const describeThese = async (list: any[]) => {
    if (!String(f.title || "").trim()) { ph.toast("Give the book a name first", { bad: true }); return; }
    wait(`Looking at ${many(list.length, "photo")}`);
    const r = await runPool(list, DESCRIBE_AT_ONCE, describe, (e: any) => e?.status === 429 || e?.needsSettings === true); wait("");
    ph.toast(r.failed ? (r.firstError as any)?.message || "The assistant couldn't answer" : "Written. Check them, then save", { bad: !!r.failed });
  };
  const open = (p: any, i: number) => {
    const video = isVideoItem(p), what = video ? "video" : "photo", then = (fn: (l: any[]) => any[], said?: string) => ph.closeSheet(() => { change(fn); if (said) ph.toast(said); });
    ph.openSheet({ title: i === cover ? "The cover" : `${video ? "Video" : "Photo"} ${i + 1}`, node: <InSheet><List>
      <Row lo wrap icon="pencil" t={describedAlt(p.altText) || (video ? "Say what it shows" : "Describe it")} d="For people who can't see it, and for Google" onClick={() => ph.setSheet({ title: "What's in it", node: <Form button="Done" fields={[{ id: "alt", label: `What the ${what} shows`, kind: "long", rows: 4, max: 300 }]} start={{ alt: describedAlt(p.altText) ? p.altText : "" }} save={(v) => then((l) => l.map((x) => (x.id === p.id ? { ...x, altText: v.alt.trim() } : x)))} /> })} />
      {!video && <Row lo icon="spark" t="Describe it for me" onClick={() => ph.closeSheet(() => { void describeThese([p]); })} />}
      {!video && <Row lo icon="crop" t="Crop and touch up" d="In the whole editor" onClick={() => ph.closeSheet(() => whole("media"))} />}
      {i !== cover && <Row lo icon="star" t="Make it the cover" next={false} onClick={() => then((l) => makeCover(l, p.id), "It's the cover")} />}
      {i > 0 && <Row lo icon="up" t="Move it earlier" next={false} onClick={() => then((l) => swap(l, i, -1))} />}
      {i < photos.length - 1 && <Row lo icon="down" t="Move it later" next={false} onClick={() => then((l) => swap(l, i, 1))} />}
      {(isHiddenPhoto(p) || shown > 1) && <Row lo icon="eye" t={isHiddenPhoto(p) ? "Show it on the site" : "Hide it from readers"} next={false} onClick={() => then((l) => turnPhoto(l, p.id))} />}
      <Row lo bad icon="bin" t="Remove it" onClick={() => ph.closeSheet(() => { change((l) => l.filter((x) => x.id !== p.id)); ph.toast("Removed once you save", { label: "Undo", run: () => change((l) => [...l.slice(0, i), p, ...l.slice(i)]) }); })} />
    </List></InSheet> });
  };
  const library = async () => {
    try { const items = await mediaApi.list(); pickOne(ph, { title: "From your library", empty: "Your library is empty.", items: items.map((m) => ({ id: m.id, t: m.alt || m.name, d: m.alt ? m.name : undefined, pic: <Pic src={mainUrl(m)} name={m.name} /> })), onDone: (id) => { const m = items.find((x) => x.id === id)!; change((l) => [...l, { ...addedPhoto({ url: mainUrl(m), ...bookPhotoSizes(m) }), altText: m.alt || "" }]); } }); }
    catch { ph.toast("Your library didn't load", { bad: true }); }
  };
  return <>
    {photos.length ? <div className="grid">{photos.map((p, i) => <button type="button" key={p.id} className={`tile${isHiddenPhoto(p) ? " no" : ""}`} onClick={() => open(p, i)}>
      <span className="shot1">{p.url ? <><img src={smallPhotoUrl(p, 480 * (photoFraming(p)?.zoom || 1))} alt="" loading="lazy" decoding="async" style={framingStyle(p)} /><PhotoToneDefs photo={p} /></> : <Pic name={f.title} />}</span>
      <span className="x"><span className="t">{isHiddenPhoto(p) ? "Hidden" : i === cover ? "Cover" : isVideoItem(p) ? `Video ${i + 1}` : `Photo ${i + 1}`}</span><span className="d"><span>{!describedAlt(p.altText) ? "Not described" : photoFraming(p) || photoAdjust(p) ? "Touched up" : "Described"}</span></span></span></button>)}</div>
      : <Say icon="image">No photos yet. The first one is the cover.</Say>}
    <List>
      {room > 0 && <FileRow t="Add photos" accept="image/*" multiple onFiles={(l) => { void add(l, false); }} />}
      {room > 0 && videos < MAX_BOOK_VIDEOS && <FileRow t="Add a video" d={`Up to ${MAX_BOOK_VIDEOS}, MP4 is best`} accept={BOOK_VIDEO_ACCEPT} onFiles={(l) => { void add(l, true); }} />}
      {room > 0 && <Row lo t="From your library" onClick={() => { void library(); }} />}
      {room > 0 && <Row lo t="From a web address" onClick={() => ph.openSheet({ title: "From a web address", node: <Form button="Add it" fields={[{ id: "url", label: "The photo's address", placeholder: "https://", required: true }]} save={(v) => { if (!/^https?:\/\/\S+\.\S+/i.test(v.url.trim())) return "That isn't a full web address."; ph.closeSheet(() => change((l) => [...l, addedPhoto({ url: v.url.trim() })])); }} /> })} />}
      {bare.length > 0 && <Row lo icon="spark" t={`Describe ${many(bare.length, "photo")} for me`} onClick={() => { void describeThese(bare); }} />}
    </List>
  </>;
}

/* ── Editions, or a gift card's amounts ────────────────────────────── */

export function Editions({ f, put, counted, rates }: PartProps) {
  const ph = usePh(), gift = isGiftCardProduct(f), list: any[] = f.variants, name = gift ? "amount" : "edition";
  const change = (fn: (v: any[]) => any[]) => put((b: any) => ({ ...b, variants: fn(b.variants) }));
  const open = (v: any, fresh = false) => ph.openSheet({ title: fresh ? `A new ${name}` : gift ? "This amount" : "This edition", node: <Edition v={v} f={f} gift={gift} fresh={fresh} locked={counted(v.id)}
    done={(next) => ph.closeSheet(() => change((l) => (fresh ? [...l, next] : l.map((x) => (x.id === v.id ? next : x)))))}
    copy={() => ph.closeSheet(() => change((l) => [...l, copyEdition(v)]))}
    remove={() => ph.setSheet({ title: `Remove this ${name}?`, node: <Sure danger yes="Remove it" text={`${v.name || `This ${name}`} goes when you save. Readers can't buy it after that.`} run={() => ph.closeSheet(() => change((l) => l.filter((x) => x.id !== v.id)))} /> })} /> });
  return <>
    {list.length ? <List>{list.map((v, i) => <Row key={v.id || i} t={v.name || "No name yet"} d={gift ? "" : `${Number(v.stockLevel ?? v.stock) || 0} left${v.shelfLocation ? `, ${v.shelfLocation}` : ""}${v.digital ? ", a file" : ""}`} end={v.price === "" || v.price == null ? "No price" : money(v.price)} onClick={() => open(v)} />)}</List>
      : <Say>{gift ? "No amounts yet. Add at least one." : "One book, one price. Add an edition to sell a signed or special one beside it."}</Say>}
    {gift && <div className="opts up1">{[10, 25, 50, 100].filter((n) => !list.some((v) => Number(v.price) === n)).map((n) => <button type="button" key={n} onClick={() => change((l) => [...l, giftAmount(n, rates)])}>CA${n}</button>)}</div>}
    <div className="gap" />
    <Btn full icon="plus" onClick={() => open(gift ? { ...giftAmount(0, rates), name: "", price: "" } : newEdition(f, rates), true)}>{gift ? "Another amount" : "Add an edition"}</Btn>
    {!gift && list.length > 1 && <p className="quiet">Readers pick one before it goes in the bag. The prices and copies here are the ones that count.</p>}
  </>;
}
function Edition({ v, f, gift, fresh, locked, done, copy, remove }: { v: any; f: any; gift: boolean; fresh: boolean; locked: string; done: (v: any) => void; copy: () => void; remove: () => void }) {
  const ph = usePh(), [x, setX] = useState(v), [busy, setBusy] = useState(false), own = !!f.manualCurrencyOverrides, had = Number(v.stockLevel ?? v.stock) || 0;
  const [t, setT] = useState<Values>({ name: v.name || "", price: v.price === "" || v.price == null ? "" : String(v.price), usdPrice: String(v.usdPrice ?? ""), eurPrice: String(v.eurPrice ?? ""), stock: String(had), sku: v.sku || "", shelfLocation: v.shelfLocation || "", photoUrl: v.photoUrl || "", digital: v.digital === true ? "1" : "" });
  const set = (k: string, s: string) => setT((w) => ({ ...w, [k]: ["price", "usdPrice", "eurPrice"].includes(k) ? digits(s) : k === "stock" ? digits(s, true) : s }));
  const pics = f.photos.flatMap((p: any, i: number) => (isVideoItem(p) || !p.url ? [] : [[p.url, describedAlt(p.altText) ? `${i + 1}. ${describedAlt(p.altText).slice(0, 40)}` : `Photo ${i + 1}`] as [string, string]]));
  const finish = () => {
    const next: any = { ...x, name: t.name.trim(), price: t.price === "" ? "" : Number(t.price), sku: t.sku, ...(own && !gift ? { usdPrice: Number(t.usdPrice) || 0, eurPrice: Number(t.eurPrice) || 0 } : {}) };
    if (!gift) { if (t.shelfLocation || v.shelfLocation) next.shelfLocation = t.shelfLocation; next.photoUrl = t.photoUrl; if (t.digital || v.digital !== undefined) next.digital = t.digital === "1"; if (!locked && (Number(t.stock) || 0) !== had) { next.stock = Number(t.stock) || 0; next.stockLevel = next.stock; } }
    done(next);
  };
  const file = async (l: FileList | null) => { if (!l?.[0]) return; setBusy(true); try { const s = await storeDownload(l[0]); setX((w: any) => ({ ...w, ...s })); } catch { ph.toast("The file didn't go up. Try again", { bad: true }); } finally { setBusy(false); } };
  return <InSheet foot={<Btn k full busy={busy} disabled={t.price === "" || (gift && !(Number(t.price) > 0))} onClick={finish}>{busy ? "Putting the file up" : "Done"}</Btn>}>
    <Fields v={t} set={set} fields={[{ id: "name", label: gift ? "What people see" : "Name", placeholder: gift ? "CA$25" : "Signed" }, { id: "price", label: gift ? "Worth" : "Price", kind: "money" }, own && !gift && { id: "usdPrice", label: "In US dollars", kind: "money" }, own && !gift && { id: "eurPrice", label: "In euros", kind: "money" }, !gift && !locked && { id: "stock", label: "Copies left", kind: "number" }]} />
    {!gift && locked && <Say>{locked === "linked" ? `The inventory app counts this one: ${had} left.` : "Its copies can't be changed here now."}</Say>}
    {!gift && <WeightRow value={x.weight || ""} onChange={(weight) => setX((w: any) => ({ ...w, weight }))} />}
    <Fields v={t} set={set} fields={[!gift && { id: "shelfLocation", label: "Where it sits", placeholder: "Shelf A1" }, { id: "sku", label: "Your own code (SKU)" }, !gift && pics.length > 0 && { id: "photoUrl", label: "Its own photo", kind: "pick", options: [["", "The book's cover"], ...(t.photoUrl && !pics.some(([u]: [string, string]) => u === t.photoUrl) ? [[t.photoUrl, "The one it has"] as [string, string]] : []), ...pics] }, !gift && { id: "digital", label: "A file, not a book", kind: "switch" }]} />
    {!gift && t.digital === "1" && <List>{x.digitalFileName ? <Row lo wrap t={String(x.digitalFileName).replace(/^\d{10,}-/, "")} d="People who buy this one get it" end="Remove" next={false} onClick={() => setX((w: any) => ({ ...w, digitalFileName: "", digitalFilePath: "" }))} /> : <FileRow t="Put its file up" d="Until then they get the book's main file" accept=".pdf,.epub,.mp3,.m4a,.zip" onFiles={(l) => { void file(l); }} />}</List>}
    {!fresh && <List><Row lo icon="layers" t="Make another like it" next={false} onClick={copy} /><Row lo bad icon="bin" t="Remove it" onClick={remove} /></List>}
  </InSheet>;
}

/* ── Extras, sets and companions ───────────────────────────────────── */

export function Extras({ f, put, id, books }: PartProps) {
  const ph = usePh(), adds: any[] = f.addOns, parts: any[] = f.bundleItems, [setOn, setSetOn] = useState(isBoxSet(f)), by = (x: string) => books.find((b) => b.id === x), mine = Array.isArray(f.relatedBookIds);
  const choice = (b: any) => ({ id: b.id, t: b.title || "No name", d: b.status !== "published" ? "Not on the site" : undefined, pic: <Pic src={coverOf(b)} name={b.title} /> });
  const extra = (a: any, fresh = false) => ph.openSheet({ title: fresh ? "A new extra" : "This extra", node: <Extra a={a} fresh={fresh} done={(n) => ph.closeSheet(() => put({ addOns: fresh ? [...adds, n] : adds.map((x) => (x.id === a.id ? n : x)) }))} remove={() => ph.closeSheet(() => put({ addOns: adds.filter((x) => x.id !== a.id) }))} /> });
  const addExtra = () => ph.openSheet({ title: "Add an extra", node: <InSheet><List>{ADD_ON_PRESETS.map((p) => <Row key={p.key} t={p.label} d={p.kind === "text" ? "They type a few words" : "They tick it"} end={money(p.price)} onClick={() => ph.setSheet({ title: "A new extra", node: <Extra a={newAddOn(p)} fresh done={(n) => ph.closeSheet(() => put({ addOns: [...adds, n] }))} remove={() => {}} /> })} />)}<Row t="Something else" onClick={() => ph.setSheet({ title: "A new extra", node: <Extra a={newAddOn()} fresh done={(n) => ph.closeSheet(() => put({ addOns: [...adds, n] }))} remove={() => {}} /> })} /></List></InSheet> });
  const turn = (on: boolean) => { if (on || !parts.length) { setSetOn(on); return; } ph.openSheet({ title: "Not a set any more?", node: <Sure danger yes="Take them out" text={`The ${many(parts.length, "book")} in it ${parts.length === 1 ? "is" : "are"} taken out once you save. The books themselves stay as they are.`} run={() => ph.closeSheet(() => { setSetOn(false); put({ bundleItems: [] }); })} /> }); };
  const choose = () => pickMany(ph, { title: "What's in the set", start: parts.map((p) => p.bookId), items: books.filter((b) => !bundlePartProblem(b, id)).map(choice), onDone: (ids) => put({ bundleItems: [...parts.filter((p) => ids.includes(p.bookId)), ...ids.filter((x) => !parts.some((p) => p.bookId === x)).slice(0, Math.max(0, MAX_BUNDLE_PARTS - parts.length)).map((x) => { const e = by(x)?.variants || []; return { bookId: x, variantId: e.length === 1 ? e[0].id : null, quantity: 1 }; })] }) });
  const edition = (i: number) => pickOne(ph, { title: "Which edition", items: (by(parts[i].bookId)?.variants || []).map((v: any) => ({ id: v.id, t: v.name || "No name" })), onDone: (v) => put({ bundleItems: parts.map((p, j) => (j === i ? { ...p, variantId: v } : p)) }) });
  const sets = bundleAvailable(f, by);
  return <>
    {!setOn && <><Sec title="Extras people can add" action={adds.length < MAX_ADD_ONS ? "Add one" : undefined} onAction={addExtra} />
      {adds.length ? <List>{adds.map((a) => <Row key={a.id} t={a.label || "No name yet"} d={`${a.kind === "text" ? `A few words, up to ${a.maxLength || 120} letters` : "They tick it"}${a.enabled === false ? ", switched off" : ""}`} end={money(a.price)} onClick={() => extra(a)} />)}</List> : <Say icon="gift">None yet. A signed copy, gift wrap, a few words inside.</Say>}</>}
    <Sec title="A set of books" />
    <div className="formtop"><Toggle t="This is several books sold together" d={setOn && parts.length ? (Number.isFinite(sets) ? `You can make ${many(sets, "set")} from what's here` : "Its books aren't counted") : undefined} on={setOn} onChange={turn} /></div>
    {setOn && <>{parts.length > 0 && <List>{parts.map((p, i) => { const b = by(p.bookId), eds = b?.variants || []; return <div className="row" key={p.bookId}><button type="button" className="m plainb" onClick={() => (eds.length ? edition(i) : choose())}><span className="t">{b?.title || "A book that's gone"}</span><span className="d">{eds.length ? eds.find((v: any) => v.id === p.variantId)?.name || "Choose its edition" : "In each set"}</span></button><Stepper label={`How many of ${b?.title || "it"}`} value={Number(p.quantity) || 1} min={1} max={20} onChange={(quantity) => put({ bundleItems: parts.map((x, j) => (j === i ? { ...x, quantity } : x)) })} /></div>; })}</List>}<div className="gap" /><Btn full onClick={choose}>{parts.length ? "Change what's in it" : "Choose the books"}</Btn></>}
    <Sec title="You may also like" />
    <div className="formtop"><Toggle t="Choose them myself" d={mine ? "Up to four, in the order you tick them. None hides the list." : "Now it shows books of the same kind."} on={mine} onChange={(on) => put((b: any) => { const n = { ...b }; if (on) n.relatedBookIds = []; else delete n.relatedBookIds; return n; })} /></div>
    {mine && <List>{f.relatedBookIds.map((x: string, i: number) => <Row key={x} lo t={`${i + 1}. ${by(x)?.title || "A book that's gone"}`} end={i ? "Move up" : ""} next={false} onClick={i ? () => put({ relatedBookIds: swap(f.relatedBookIds, i, -1) }) : undefined} />)}
      <Row lo icon="books" t={f.relatedBookIds.length ? "Change them" : "Choose books"} onClick={() => pickMany(ph, { title: "You may also like", start: f.relatedBookIds, items: books.filter((b) => b.id !== id).map(choice), onDone: (ids) => { put({ relatedBookIds: ids.slice(0, 4) }); if (ids.length > 4) ph.toast("Four fit, so the first four are used"); } })} /></List>}
  </>;
}
function Extra({ a, fresh, done, remove }: { a: any; fresh: boolean; done: (a: any) => void; remove: () => void }) {
  const [t, setT] = useState<Values>({ label: a.label || "", price: a.price === "" ? "" : String(a.price), kind: a.kind === "text" ? "text" : "option", max: String(a.maxLength || 120), on: a.enabled === false ? "" : "1" }), text = t.kind === "text", max = Number(t.max);
  const wrong = { max: text && !(max >= 1 && max <= 300) ? "From 1 to 300." : "" };
  const finish = () => { const { maxLength: _was, ...rest } = a; done({ ...rest, label: t.label.trim(), price: Number(t.price) || 0, kind: text ? "text" : "option", ...(text ? { maxLength: max } : {}), enabled: t.on === "1" }); };
  return <InSheet foot={<Btn k full disabled={!t.label.trim() || t.price === "" || !!wrong.max} onClick={finish}>Done</Btn>}>
    <Fields v={t} wrong={wrong} set={(k, v) => setT((s) => ({ ...s, [k]: k === "price" ? digits(v) : k === "max" ? digits(v, true) : v }))} fields={[{ id: "label", label: "Name", placeholder: "Signed copy", max: 80 }, { id: "price", label: "Price for each copy", kind: "money", hint: "0 makes it free." }, { id: "kind", label: "They answer with", kind: "pick", options: [["option", "A tick"], ["text", "A few words"]] }, text && { id: "max", label: "Most letters", kind: "number" }, { id: "on", label: "Offer it", kind: "switch" }]} />
    {!fresh && <List><Row lo bad icon="bin" t="Remove it" onClick={remove} /></List>}
  </InSheet>;
}

/* ── Where it is filed ─────────────────────────────────────────────── */

export function Categories({ f, put }: PartProps) {
  const ph = usePh(), { data: all, failed, again } = useLoad<any[]>("shop-categories", async () => { const d = ((await adminApi.getSettings()) as any)?.design?.categories; return normalizeCategories(Array.isArray(d) ? d : [...CATEGORIES]); });
  const { data: looks } = useLoad<Array<{ id: string; name: string; published: boolean }>>("book-page-looks", () => adminApi.getAlternateTemplates("productPage")), [tag, setTag] = useState("");
  // "PUBLICATIONS" already shows every book, so a book isn't filed under it.
  const can = (all || []).filter((c) => c?.name && c.name !== "PUBLICATIONS"), under = (c: any) => can.find((p) => p.id === parentOf(c, all || []))?.name;
  const addTags = () => { const t = tag.split(",").map((x) => x.trim()).filter(Boolean); if (t.length) put((b: any) => ({ ...b, tags: [...new Set([...b.tags, ...t])] })); setTag(""); };
  const make = () => ph.openSheet({ title: "A new category", node: <Form button="Make it" note="It shows in your shop's menus straight away." fields={[{ id: "name", label: "Name", required: true, placeholder: "Zines" }, { id: "under", label: "Sits under", kind: "pick", options: [["", "Nothing, it's on its own"], ...can.filter((c) => !parentOf(c, all || [])).map((c) => [c.id, c.name] as [string, string])] }]}
    save={async (v) => { const made = await addCategory(v.name.trim(), v.under, all || []); if (!made) return "You have one by that name."; await again(); put((b: any) => ({ ...b, categories: [...new Set([...b.categories, made.name])] })); ph.closeSheet(() => ph.toast("Made, and this book is in it once you save")); }} /> });
  const lost = f.templateId && looks && !looks.some((l) => l.id === f.templateId);
  return <>
    <Sec title="Categories" action={all ? "Make a new one" : undefined} onAction={make} />
    <List><Row wrap t={f.categories.length ? f.categories.join(", ") : "None yet"} d={failed ? "Your categories didn't load" : "Press to choose"} onClick={() => { if (failed) { void again(); return; } pickMany(ph, { title: "Categories", start: f.categories, items: can.map((c) => ({ id: c.name, t: c.name, d: under(c) ? `Under ${under(c)}` : undefined })), onDone: (categories) => put({ categories }) }); }} /></List>
    <Sec title="Tags" />
    {f.tags.length > 0 && <div className="opts up1">{f.tags.map((x: string) => <button type="button" key={x} aria-label={`Remove ${x}`} onClick={() => put({ tags: f.tags.filter((y: string) => y !== x) })}>{x} ×</button>)}</div>}
    <form className="formtop addline" onSubmit={(e) => { e.preventDefault(); addTags(); }}><Fields v={{ tag }} set={(_, v) => setTag(v)} fields={[{ id: "tag", label: "Add tags", placeholder: "documentary, family", hint: "People find the book by these when they search." }]} /><Btn type="submit" disabled={!tag.trim()}>Add</Btn></form>
    {looks && (looks.length > 0 || f.templateId) && <><Sec title="How its page looks" /><div className="formtop"><Fields v={{ look: f.templateId || "" }} set={(_, v) => put({ templateId: v || null })} fields={[{ id: "look", label: "Layout", kind: "pick", hint: lost ? "The one it used is gone, so it shows the usual page." : undefined, options: [["", "The usual"], ...(lost ? [[f.templateId, "One that's gone"] as [string, string]] : []), ...looks.map((l) => [l.id, `${l.name}${l.published ? "" : ", not on the site yet"}`] as [string, string])] }]} /></div></>}
  </>;
}

/* ── On Google ─────────────────────────────────────────────────────── */

export function Google({ f, put, id }: PartProps) {
  const ph = usePh(), g = useBookListing({ ...f, id }), [busy, setBusy] = useState(""), links: Array<{ name: string; url: string }> = Array.isArray(f.creatorLinks) ? f.creatorLinks.map((l: any) => ({ name: String(l?.name || ""), url: String(l?.url || "") })) : [];
  const has = !!(String(f.metaTitle || "").trim() || String(f.metaDescription || "").trim());
  const sure = (run: () => void) => { if (!has) { run(); return; } ph.openSheet({ title: "Write these again?", node: <Sure yes="Write them" no="Keep mine" text="The name and words for Google are written from the book's details. Nothing is saved until you press Save." run={() => ph.closeSheet(run)} /> }); };
  const usual = () => sure(() => { const a = autoBookSeo(f, g.siteName); if (!a.metaTitle && !a.metaDescription) { ph.toast("Add the name and words of the book first", { bad: true }); return; } put({ ...(a.metaTitle ? { metaTitle: a.metaTitle } : {}), ...(a.metaDescription ? { metaDescription: a.metaDescription } : {}) }); });
  const write = () => { if (!String(f.title || "").trim()) { ph.toast("Give the book a name first", { bad: true }); return; } sure(() => { setBusy("write"); askAi("bookSeo", bookAiInput(f), { siteName: g.siteName }).then((o) => { put({ ...(o.metaTitle ? { metaTitle: o.metaTitle } : {}), ...(o.metaDescription ? { metaDescription: o.metaDescription } : {}) }); ph.toast("Written. Check it before you save"); }).catch((e) => ph.toast(e?.message || "The assistant couldn't answer", { bad: true })).finally(() => setBusy("")); }); };
  const look = () => { setBusy("look"); googleAnalyticsApi.searchConsoleSubmit([g.url]).then((r) => { const s = summarizeSubmitAnswer(r); ph.toast(s.message, { bad: !s.ok || s.needsFullAccess }); }).catch((e) => ph.toast(e?.message || "Couldn't ask just now", { bad: true })).finally(() => setBusy("")); };
  const link = (i: number) => { const l = links[i], free = bookCreators(f).find((n) => !links.some((x) => x.name.trim().toLowerCase() === n.toLowerCase())); ph.openSheet({ title: l ? "This artist's site" : "An artist's site", node: <LinkSheet start={l || { name: free || "", url: "" }} fresh={!l} done={(n) => ph.closeSheet(() => put({ creatorLinks: l ? links.map((x, j) => (j === i ? n : x)) : [...links, n] }))} remove={() => ph.closeSheet(() => put({ creatorLinks: links.filter((_, j) => j !== i) }))} /> }); };
  return <>
    <div className="card goo"><span className="sm">{g.url.replace(/^https?:\/\//, "").replace(/\//g, " › ") || "Its address on your site"}</span><b>{g.title || "The book's name"}</b><p className="sm">{g.description || "Its words"}</p></div>
    <div className="two1"><Btn w s icon="spark" busy={busy === "write"} onClick={write}>{busy === "write" ? "Writing" : "Write it for me"}</Btn><Btn w s onClick={usual}>From the book</Btn></div>
    <div className="formtop"><PartFields f={f} put={put} fields={[{ id: "metaTitle", label: "Name on Google", placeholder: g.title }, { id: "metaDescription", label: "Words on Google", kind: "long", rows: 4, placeholder: g.description, hint: `${g.description.length} letters. About 80 to 160 is best.` }, { id: "aboutHeading", label: "Heading over the book's words", placeholder: "A photobook about…" }, { id: "seoImage", label: "Picture when shared", placeholder: "https://", hint: "Empty uses the cover." }, { id: "seoNoindex", label: "Keep it off Google", kind: "switch", hint: f.seoNoindex ? "People can still find it in your shop." : undefined }]} /></div>
    <Sec title="The artist's own site" action={links.length < 10 ? "Add one" : undefined} onAction={() => link(-1)} />
    {links.length ? <List>{links.map((l, i) => <Row key={i} lo t={l.name || "No name"} d={l.url.replace(/^https?:\/\//, "")} onClick={() => link(i)} />)}</List> : <Say>It tells Google who made the book, and links them from its page.</Say>}
    <Sec title="Checks" />
    <List>{g.checks.map((c) => <Row key={c.id} lo wrap t={c.label} end={c.ok ? "✓" : "To do"} />)}</List>
    {g.url && !f.seoNoindex && f.status === "published" && <><div className="gap" /><Btn full busy={busy === "look"} icon="search" onClick={look}>{busy === "look" ? "Asking" : "Ask Google to look again"}</Btn></>}
  </>;
}
function LinkSheet({ start, fresh, done, remove }: { start: { name: string; url: string }; fresh: boolean; done: (l: { name: string; url: string }) => void; remove: () => void }) {
  const [v, setV] = useState<Values>({ ...start }), bad = !!v.url.trim() && !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(v.url.trim());
  return <InSheet foot={<Btn k full disabled={!v.name.trim() || !v.url.trim() || bad} onClick={() => done({ name: v.name.trim(), url: v.url.trim() })}>Done</Btn>}>
    <Fields v={v} set={(k, x) => setV((s) => ({ ...s, [k]: x }))} wrong={{ url: bad ? "The full address, starting with https://" : "" }} fields={[{ id: "name", label: "Who", hint: "Spelled as it is on the book." }, { id: "url", label: "Their site", placeholder: "https://" }]} />
    {!fresh && <List><Row lo bad icon="bin" t="Remove it" onClick={remove} /></List>}
  </InSheet>;
}

/* ── The shop's own questions ──────────────────────────────────────── */

export function Asks({ f, put, whole }: PartProps) {
  const { data, failed, again } = useLoad<BookFieldDef[]>("book-fields", () => adminApi.getBookFields()), said: Values = f.custom || {};
  const set = (k: string, v: string) => put((b: any) => { const custom = { ...(b.custom || {}) }; if (v) custom[k] = v.slice(0, MAX_FIELD_VALUE); else delete custom[k]; return { ...b, custom }; });
  if (!data) return failed ? <Say tone="hot" icon="alert">Your questions didn't load. <button type="button" className="b6" onClick={() => { void again(); }}>Try again</button></Say> : <p className="quiet">Reading your questions</p>;
  return <>
    {data.length ? <div className="formtop"><Fields v={Object.fromEntries(data.map((d) => [d.key, said[d.key] || ""]))} set={set} fields={data.map((d) => ({ id: d.key, label: d.label, hint: d.help, kind: d.kind === "multiline" ? "long" : d.kind === "number" ? "number" : d.kind === "date" ? "date" : d.kind === "url" || d.kind === "image" ? "url" : "text" } as const))} /></div> : <Say>None yet. Add a question, like Series or Translator, and every book can answer it.</Say>}
    <List><Row lo icon="sliders" t="Change the questions" d="In the whole editor" onClick={() => whole("more")} /></List>
  </>;
}
