// Postage: the profiles and what each place pays, a zone, a price, trying it as a reader, and labels.
import { useEffect, useState } from "react";
import { adminApi } from "../../api";
import { blockingIssues, MAX_LIVE_RATE_EXTRA, newRate, newShippingId, newZone, numOrNull, withoutRate, withoutZone, withRate, withRateCopy, withZone, withZoneCopy, zoneHasPlaces } from "../../shippingEdit";
import { carrierIssues, RATE_TYPES, rateIssues, shippingIssueTab, starterZones, summarizeShipping, type ShippingIssue } from "../../shippingHealth";
import { buildNewProfile, duplicateProfile, newProfileProblems, profileSummary, PROFILE_STARTERS, starterPrices, type ProfileStarterId, type QuickZonePrice } from "../../shippingProfileStarters";
import { assignedCountryNames, countryName, remainingCountryNames } from "../../shippingCountries";
import { CONTINENTS, COUNTRIES, describeZoneGeography } from "../../../features/site/shippingZones";
import { quoteShipping } from "../../../features/site/shippingEngine";
import { useSettingsDirty } from "../../settingsDirty";
import { plainError } from "../../plainError";
import type { Parcel, ParcelPreset } from "../../LabelBuyer";
import { Big, Btn, Chips, Failed, Fields, InSheet, List, PageTop, Pill, Round, Row, Say, Screen, Sec, Seg, Sure, Toggle, Waiting, cx, usePh, type PhoneApp, type Values } from "../kit";
import { pickMany } from "../pickers";
import { loadBooks, useBooks } from "../phoneData";
import { useLoad } from "../useLoad";
import { many } from "../orderWork";
import { at, full } from "../phoneRoute";

const GENERAL = "general-profile";
const digits = (v: string) => v.replace(",", ".").replace(/[^\d.]/g, "");
const text = (v: unknown) => (v == null ? "" : String(v));
const cad = (n: unknown) => (Number(n) > 0 ? `CA$${Number(n).toFixed(2).replace(/\.00$/, "")}` : "Free");
/** A price in a few words: "CA$14, then CA$4 for each extra". */
export function priceWords(r: any): string {
  const t = r.type || "flat", n = (v: unknown) => `CA$${Number(v || 0).toFixed(2).replace(/\.00$/, "")}`, base = n(r.base);
  if (t === "free" || t === "pickup") return "Free";
  const main = t === "order" ? `${base} an order` : t === "weight" ? `${base}, and ${n(r.perKg)} a kilo` : t === "percent" ? `${base}, and ${Number(r.percent || 0)}% of the books` : Number(r.additional) > 0 ? `${base}, then ${n(r.additional)} for each extra` : `${base}, however many`;
  return [main, Number(r.handlingFee) > 0 && `${n(r.handlingFee)} for packing`, Number(r.freeOver) > 0 && `free over ${n(r.freeOver)}`].filter(Boolean).join(", ");
}
/** When a price is offered: "orders from CA$75". Empty: always. */
export function whenWords(r: any): string {
  const has = (v: unknown) => v != null && v !== "" && Number.isFinite(Number(v)), money = (v: unknown) => `CA$${Number(v)}`, heavy = (v: unknown) => (Number(v) >= 1000 ? `${Number(v) / 1000} kg` : `${Number(v)} g`), books = (v: unknown) => many(Number(v), "book");
  const span = (lo: unknown, hi: unknown, say: (v: unknown) => string, what: string) => (has(lo) && has(hi) ? `${what}from ${say(lo)} to ${say(hi)}` : has(lo) ? `${what}from ${say(lo)}` : has(hi) ? `${what}up to ${say(hi)}` : "");
  return [span(r.minPrice, r.maxPrice, money, "orders "), span(r.minWeight, r.maxWeight, heavy, "parcels "), span(r.minItems, r.maxItems, books, "")].filter(Boolean).join(", ");
}
/** The first read also moves very old rates into a profile, as the page on a computer does. */
export const useProfiles = () => useLoad<any[]>("ship-profiles", async () => { await adminApi.migrateShippingProfiles(); return adminApi.getShippingProfiles(); });
export const useShippo = () => useLoad<any>("shippo", () => adminApi.getShippoConfig());

/** Keeps a changed profile. What would stop some readers checking out is said first, and needs a yes. */
function useKeepProfile() {
  const ph = usePh(), { data, again } = useProfiles(), { books } = useBooks(), [busy, setBusy] = useState(false);
  const write = async (profile: any, said: string, then?: () => void) => {
    setBusy(true);
    try { await adminApi.updateShippingProfile(profile.id, profile); await again(); ph.toast(said); then?.(); return true; }
    catch (e) { ph.toast(plainError(e, "That didn't save, so nothing changed"), { bad: true }); return false; }
    finally { setBusy(false); }
  };
  const keep = async (profile: any, said: string, then?: () => void) => {
    const was = (data || []).find((p) => p.id === profile.id), old = was ? blockingIssues(was, data || [], books).map((i) => i.id) : [];
    const stops = blockingIssues(profile, data || [], books);
    if (!stops.length) { await write(profile, said, then); return; }
    ph.openSheet({ title: old.length && stops.every((i) => old.includes(i.id)) ? "Still something to fix" : "Save it anyway?", node: <Sure yes="Save anyway" no="Go back" text={<>{stops.map((i) => <span key={i.id} className="blk b6">{i.label}</span>)}<span className="blk sm" style={{ marginTop: 8 }}>Some readers may not be able to check out until this is fixed.</span></>} run={async () => { if (await write(profile, said)) ph.closeSheet(then); }} /> });
  };
  return { keep, busy };
}
const Gone = ({ title }: { title: string }) => <Screen top={<PageTop title={title} />}><Big title="Not here" sub="It was deleted." /></Screen>;
/** One profile, once they are read. */
function useProfile(id: string) { const r = useProfiles(); return { ...r, profile: r.data?.find((p) => p.id === id) }; }
const Hold = ({ title, close, failed, again }: { title: string; close?: boolean; failed: boolean; again: () => unknown }) => <Screen top={<PageTop title={title} close={close} />}>{failed ? <Failed what="Your postage" retry={() => { void again(); }} /> : <Waiting label="Loading your postage" />}</Screen>;

/* ── The first page ────────────────────────────────────────────────── */

export function Postage() {
  const ph = usePh(), { data, failed, again } = useProfiles(), { data: shippo } = useShippo(), { books, ready } = useBooks();
  if (!data) return <Hold title="Postage" failed={failed} again={again} />;
  const sum = summarizeShipping(data, ready ? books : []), issues = [...sum.issues, ...carrierIssues(shippo)], stops = issues.filter((i) => i.severity === "blocking");
  const open = (i: ShippingIssue) => ph.go(shippingIssueTab(i) === "carrier" ? at("labels") : i.profileId ? at("post-profile", i.profileId) : at("post-new"));
  return (
    <Screen top={<PageTop title="Postage" />} foot={<Btn k w icon="plus" onClick={() => ph.go(at("post-new"))}>New profile</Btn>}>
      <Big title={stops.length ? "Some readers can't check out" : "Checkout is ready"} sub={stops.length ? `${many(stops.length, "thing")} to fix` : `${many(sum.zoneCount, "zone")} with a price`} />
      {issues.map((i) => <div key={i.id} className={cx("card", i.severity === "blocking" && "late")}><h2>{i.label}</h2><p className="sm" style={{ margin: "4px 0 14px" }}>{i.detail}</p><Btn k={i.severity === "blocking"} i={i.severity !== "blocking"} s onClick={() => open(i)}>Open it</Btn></div>)}
      <Sec title="Profiles" />
      <List>{data.map((p) => { const n = books.filter((b) => b.shippingProfileId === p.id).length; return <Row key={p.id} wrap icon="truck" t={p.name || "Untitled"} d={profileSummary(p).replaceAll(" · ", ", ").replace(/\$(\d+)\.00/, "CA$$$1")} end={p.id === GENERAL ? <small>all others</small> : ready ? <small>{many(n, "book")}</small> : undefined} onClick={() => ph.go(at("post-profile", p.id))} />; })}</List>
      <Sec title="Labels and more" />
      <List>
        <Row icon="print" t="Labels and live prices" d={!shippo ? undefined : !shippo.configured ? "Shippo isn't connected" : shippo.mode === "test" ? <span className="warn">Shippo's test key</span> : shippo.dynamicRatesEnabled ? "Connected, live prices on" : "Connected"} onClick={() => ph.go(at("labels"))} />
        <Row icon="pin" t="Pickup and local delivery" onClick={() => ph.go(at("pickup"))} />
        <Row icon="target" t="Try it as a reader" onClick={() => ph.go(at("post-try"))} />
      </List>
    </Screen>
  );
}

/* ── A new profile ─────────────────────────────────────────────────── */

export function PostageNew() {
  const ph = usePh(), { data, failed, again } = useProfiles(), [starter, setStarter] = useState<ProfileStarterId>("world"), [prices, setPrices] = useState<QuickZonePrice[]>(() => starterPrices("world"));
  const [v, setV] = useState<Values>({ name: "", from: "", free: "" }), [busy, setBusy] = useState(false), [done, setDone] = useState(false), [problem, setProblem] = useState("");
  useSettingsDirty("phone-post-new", !!v.name && !done && !busy);
  if (!data) return <Hold title="New profile" close failed={failed} again={again} />;
  const from = data.find((p) => p.id === (v.from || data[0]?.id));
  const input = { name: v.name, starter, prices, copyFrom: from, freeShippingOver: starter === "copy" && v.free === "" ? undefined : v.free };
  const set = (k: string, x: string) => { setProblem(""); setV((o) => ({ ...o, [k]: k === "free" ? digits(x) : x })); };
  const price = (key: string, patch: Partial<QuickZonePrice>) => { setProblem(""); setPrices((l) => l.map((p) => (p.key === key ? { ...p, ...patch } : p))); };
  const make = async () => {
    const wrong = newProfileProblems(input, data.map((p) => p.name)); if (wrong.length) { setProblem(wrong[0]); return; }
    setBusy(true);
    try { const made = await adminApi.createShippingProfile(buildNewProfile(input, newShippingId)); await again(); setDone(true); ph.toast("Made. Choose the books that use it"); window.setTimeout(() => ph.go(at("post-profile", `${made.id}/books`), true), 0); }
    catch (e) { setProblem(plainError(e, "That didn't save")); setBusy(false); }
  };
  return (
    <Screen top={<PageTop title="New profile" close />} foot={<><div className="grow">{problem && <p className="bad b6" role="alert">{problem}</p>}<Btn k full busy={busy} disabled={!ph.online} onClick={() => { void make(); }}>Make it</Btn></div></>}>
      <Fields v={{ ...v, starter, from: from?.id || "" }} set={(k, x) => { if (k === "starter") { setProblem(""); setStarter(x as ProfileStarterId); setPrices(starterPrices(x as ProfileStarterId)); } else set(k, x); }} fields={[
        { id: "name", label: "Name", placeholder: "Zines" },
        { id: "starter", label: "Start with", kind: "pick", options: PROFILE_STARTERS.map((s) => [s.id, s.label] as [string, string]), hint: PROFILE_STARTERS.find((s) => s.id === starter)?.desc },
        starter === "copy" && { id: "from", label: "Copy this one", kind: "pick", options: data.map((p) => [p.id, p.name] as [string, string]) },
      ]} />
      {prices.map((p) => <div key={p.key}><Sec title={p.zone} /><div className="pair"><Fields v={{ first: p.first, extra: p.extra }} set={(k, x) => price(p.key, { [k]: digits(x) })} fields={[{ id: "first", label: "First book, CA$", kind: "money" }, { id: "extra", label: "Each extra, CA$", kind: "money" }]} /></div><Fields v={{ days: p.days }} set={(_, x) => price(p.key, { days: x })} fields={[{ id: "days", label: "Days on the way", placeholder: "3-7" }]} /></div>)}
      <Sec title="And" /><Fields v={v} set={set} fields={[{ id: "free", label: "Free over, CA$", kind: "money", placeholder: "Never", hint: starter === "copy" ? "Left empty it stays as in the one you copy." : undefined }]} />
    </Screen>
  );
}

/* ── One profile ───────────────────────────────────────────────────── */

type Part = "prices" | "books" | "rules";
export function PostageProfile({ arg }: { arg: string }) {
  const [id, first] = arg.split("/"), { data, profile, failed, again } = useProfile(id), [show, setShow] = useState<Part>(first === "books" ? "books" : "prices");
  if (!data) return <Hold title="Postage" failed={failed} again={again} />;
  if (!profile) return <Gone title="Postage" />;
  return <Profile key={id} p={profile} all={data} again={again} show={show} setShow={setShow} />;
}
function Profile({ p, all, again, show, setShow }: { p: any; all: any[]; again: () => Promise<unknown>; show: Part; setShow: (v: Part) => void }) {
  const ph = usePh(), { keep, busy } = useKeepProfile(), { books, ready } = useBooks(), general = p.id === GENERAL, zones: any[] = p.zones || [];
  const rules = (): Values => ({ name: text(p.name), free: text(p.freeShippingOver), pack: text(p.handlingFee), weigh: text(p.defaultItemWeightG) });
  const [v, setV] = useState<Values>(rules), dirty = JSON.stringify(v) !== JSON.stringify(rules());
  useSettingsDirty("phone-post-rules", dirty && !busy);
  const mine = books.filter((b) => b.shippingProfileId === p.id);
  const assign = () => pickMany(ph, { title: "Which books?", items: books.map((b) => { const other = b.shippingProfileId && b.shippingProfileId !== p.id ? all.find((x) => x.id === b.shippingProfileId)?.name || "another" : ""; return { id: b.id, t: b.title, d: other ? `On ${other} now` : undefined }; }), start: mine.map((b) => b.id), onDone: async (ids) => {
    try { await adminApi.assignProductsToShippingProfile(p.id, ids, mine.map((b) => b.id).filter((x) => !ids.includes(x))); await Promise.all([loadBooks(), again()]); ph.toast(`${many(ids.length, "book")} on ${p.name}`); }
    catch (e) { ph.toast(plainError(e, "The books didn't save"), { bad: true }); }
  } });
  const copy = async () => { ph.closeSheet(); try { const made = await adminApi.createShippingProfile(duplicateProfile(p, newShippingId, all.map((x) => x.name))); await again(); ph.toast("Copied. Choose the books that use it"); ph.go(at("post-profile", `${made.id}/books`)); } catch (e) { ph.toast(plainError(e, "It wasn't copied"), { bad: true }); } };
  const remove = () => ph.setSheet({ title: `Delete ${p.name}?`, node: <Sure danger yes="Delete it" text="Its books go back to the General profile and its prices." run={async () => { try { await adminApi.deleteShippingProfile(p.id); await Promise.all([again(), loadBooks()]); ph.closeSheet(() => { ph.toast("Deleted"); ph.back(); }); } catch (e) { ph.toast(plainError(e, "It wasn't deleted"), { bad: true }); } }} /> });
  const more = () => ph.openSheet({ title: p.name, node: <InSheet><List>
    <Row lo icon="target" t="Try it as a reader" onClick={() => ph.go(at("post-try", p.id))} />
    <Row lo icon="layers" t="Make a copy" next={false} onClick={() => { void copy(); }} />
    {!general && <Row lo bad icon="bin" t="Delete it" onClick={remove} />}
  </List></InSheet> });
  const saveRules = () => { void keep({ ...p, name: general ? p.name : v.name.trim(), freeShippingOver: numOrNull(v.free), handlingFee: numOrNull(v.pack), defaultItemWeightG: numOrNull(v.weigh) }, "Saved"); };
  const foot = show === "prices" ? <><Btn busy={busy} icon="plus" k w onClick={() => ph.go(at("post-zone", `${p.id}/new`))}>Add a zone</Btn></>
    : show === "books" ? (general ? undefined : <Btn k w disabled={!ready} onClick={assign}>Choose books</Btn>) : <Btn k w busy={busy} disabled={!dirty || !ph.online || (!general && !v.name.trim())} onClick={saveRules}>Save</Btn>;
  return (
    <Screen top={<PageTop title="Postage" right={<Round n="dots" label="More for this profile" onClick={more} />} />} foot={foot}>
      <Big title={p.name || "Untitled"} sub={zones.length ? `${many(zones.length, "zone")}${general ? ", for every book on no other profile" : `, ${many(mine.length, "book")}`}` : undefined} />
      <Seg label="Which part" value={show} onChange={setShow} items={[["prices", "Prices"], ["books", "Books"], ["rules", general ? "Rules" : "Name and rules"]]} />
      {show === "prices" && <>
        {!zones.length && <><Say tone="hot" icon="alert">No zones yet, so nobody can have these books sent.</Say><Btn w busy={busy} onClick={() => { void keep({ ...p, zones: starterZones(newShippingId) }, "Three zones added. Check their prices"); }}>Start me off with three</Btn></>}
        {zones.map((z) => { const rates: any[] = z.rates || [], on = rates.filter((r) => r.enabled !== false), lead = on[0]; return (
          <button type="button" key={z.id} className="card zone" onClick={() => ph.go(at("post-zone", `${p.id}/${z.id}`))}>
            <span className="between"><h2>{z.name || "Zone"}</h2>{lead && <b className="num">{lead.type === "free" || lead.type === "pickup" ? "Free" : cad(lead.base)}</b>}</span>
            {placesOf(z) !== z.name && <span className="sm blk">{placesOf(z)}</span>}
            {on.map((r) => <span key={r.id} className="sm blk">{r.name}: {priceWords(r)}{whenWords(r) ? `. Only ${whenWords(r)}` : ""}</span>)}
            {!on.length && <span className="warn sm blk b6">No price, so nobody here can check out</span>}
          </button>); })}
      </>}
      {show === "books" && (general ? <Say icon="books">Every book you don't move to another profile uses these prices.</Say> : !ready ? <Waiting /> : mine.length ? <List>{mine.map((b) => <Row key={b.id} lo t={b.title} />)}</List> : <p className="quiet">No books use these prices yet.</p>)}
      {show === "rules" && <Fields v={v} set={(k, x) => setV((o) => ({ ...o, [k]: k === "name" ? x : digits(x) }))} fields={[!general && { id: "name", label: "Name" }, { id: "free", label: "Free over, CA$", kind: "money", placeholder: "Never", hint: "Every price here becomes free at this order total." }, { id: "pack", label: "Packing, each order, CA$", kind: "money", placeholder: "0" }, { id: "weigh", label: "Weight of a book with none set, in grams", kind: "number", placeholder: "350" }]} />}
    </Screen>
  );
}

const placesOf = (z: any) => (z.restOfWorld ? "Everywhere else" : describeZoneGeography(z).replace(/ \+(\d+) more/, " and $1 more").replace(" · ", ", "));

/* ── A zone: its name, its places, its prices ──────────────────────── */

export function PostageZone({ arg }: { arg: string }) {
  const [id, zoneId] = arg.split("/"), { data, profile, failed, again } = useProfile(id);
  if (!data) return <Hold title="Zone" failed={failed} again={again} />;
  const zone = zoneId === "new" ? undefined : profile?.zones?.find((z: any) => z.id === zoneId);
  if (!profile || (zoneId !== "new" && !zone)) return <Gone title="Zone" />;
  return <Zone key={zoneId} p={profile} was={zone} />;
}
function Zone({ p, was }: { p: any; was?: any }) {
  const ph = usePh(), { keep, busy } = useKeepProfile(), [done, setDone] = useState(false);
  const [z, setZ] = useState<any>(() => (was ? { ...was, countries: (was.countries || []).map(countryName) } : newZone())), [first, setFirst] = useState({ base: "15", additional: "5" }), [problem, setProblem] = useState("");
  const plain = (x: any) => JSON.stringify({ ...x, rates: 0, countries: (x.countries || []).map(countryName) }), dirty = was ? plain(z) !== plain(was) : !!(z.name || z.countries.length || z.restOfWorld);
  useSettingsDirty("phone-post-zone", dirty && !done && !busy);
  const taken = assignedCountryNames(p.zones || [], z.id), left = remainingCountryNames(p.zones || [], z.id), set = (patch: any) => { setProblem(""); setZ((o: any) => ({ ...o, ...patch })); };
  const places = () => pickMany(ph, { title: "Which places?", items: COUNTRIES.filter((c) => !taken.has(c.name)).map((c) => ({ id: c.name, t: c.name, d: c.continent, words: c.code })), start: z.countries, onDone: (countries) => set({ countries }) });
  const save = () => {
    if (!z.name.trim()) { setProblem("Give the zone a name."); return; }
    if (!zoneHasPlaces(z)) { setProblem("Choose at least one place."); return; }
    const next = was ? { ...z, rates: was.rates } : z;
    let profile = withZone(p, next);
    if (!was) profile = withRate(profile, z.id, { ...newRate(), ...first });
    void keep(profile, was ? "Saved" : "Added, with its price", () => { setDone(true); window.setTimeout(ph.back, 0); });
  };
  const more = () => was && ph.openSheet({ title: was.name, node: <InSheet><List>
    <Row lo icon="layers" t="Make a copy" d="Its prices, with no places yet" next={false} onClick={() => ph.closeSheet(() => { void keep(withZoneCopy(p, was), "Copied. Choose its places", () => { setDone(true); window.setTimeout(ph.back, 0); }); })} />
    <Row lo bad icon="bin" t="Delete it" onClick={() => ph.setSheet({ title: `Delete ${was.name}?`, node: <Sure danger yes="Delete it" text="Its prices go too. Readers there get the prices of “everywhere else”, if you have that zone." run={() => ph.closeSheet(() => { void keep(withoutZone(p, was.id), "Deleted", () => { setDone(true); window.setTimeout(ph.back, 0); }); })} /> })} />
  </List></InSheet> });
  return (
    <Screen top={<PageTop title={was ? "Zone" : "New zone"} close={!was} right={was && <Round n="dots" label="More for this zone" onClick={() => more()} />} />} foot={<div className="grow">{problem && <p className="bad b6" role="alert">{problem}</p>}<Btn k full busy={busy} disabled={!dirty || !ph.online} onClick={save}>{was ? "Save" : "Add this zone"}</Btn></div>}>
      <Fields v={{ name: z.name }} set={(_, x) => set({ name: x })} fields={[{ id: "name", label: "Name", placeholder: "South America" }]} />
      <List><Toggle t="Everywhere else" d="Every place no other zone names" on={z.restOfWorld === true} onChange={(on) => set({ restOfWorld: on, ...(on ? { countries: [], continents: [] } : {}) })} />
        {!z.restOfWorld && <Row lo wrap icon="globe" t={z.countries.length ? many(z.countries.length, "place") : z.continents?.length ? z.continents.join(", ") : "Choose places"} d={z.countries.slice(0, 6).join(", ") + (z.countries.length > 6 ? ` and ${z.countries.length - 6} more` : "")} onClick={places} />}</List>
      {!z.restOfWorld && <Chips label="Add many at once" onChange={(c: string) => set({ countries: [...new Set([...z.countries, ...(c === "left" ? left : COUNTRIES.filter((x) => x.continent === c && !taken.has(x.name)).map((x) => x.name))])] })} items={[...CONTINENTS.map((c) => [c as string, `+ ${c}`] as [string, string]), ["left", `+ All ${left.length} left`]]} />}
      {was ? <><Sec title="Prices" action="Add one" onAction={() => ph.go(at("post-rate", `${p.id}/${was.id}/new`))} />
        {was.rates?.length ? <List>{was.rates.map((r: any) => <Row key={r.id} wrap t={r.name} d={[priceWords(r), whenWords(r) && `Only ${whenWords(r)}`, r.deliveryDays && `${r.deliveryDays} days`].filter(Boolean).join(". ")} end={r.enabled === false ? <Pill>Off</Pill> : undefined} onClick={() => ph.go(at("post-rate", `${p.id}/${was.id}/${r.id}`))} />)}</List> : <Say tone="hot" icon="alert">No price yet, so readers here can't check out.</Say>}</>
        : <><Sec title="What they pay" /><div className="pair"><Fields v={first} set={(k, x) => setFirst((o) => ({ ...o, [k]: digits(x) }))} fields={[{ id: "base", label: "First book, CA$", kind: "money" }, { id: "additional", label: "Each extra, CA$", kind: "money" }]} /></div></>}
    </Screen>
  );
}

/* ── A price ───────────────────────────────────────────────────────── */

const WAY: Record<string, string> = { flat: "First book, then each extra", order: "One price per order", weight: "Weight", percent: "Part of the order", free: "Free", pickup: "Free pickup" };
const NUMBERS = ["base", "additional", "perKg", "percent", "handlingFee", "freeOver", "minPrice", "maxPrice", "minWeight", "maxWeight", "minItems", "maxItems"];
export function PostageRate({ arg }: { arg: string }) {
  const [id, zoneId, rateId] = arg.split("/"), { data, profile, failed, again } = useProfile(id);
  if (!data) return <Hold title="A price" failed={failed} again={again} />;
  const zone = profile?.zones?.find((z: any) => z.id === zoneId), rate = rateId === "new" ? undefined : zone?.rates?.find((r: any) => r.id === rateId);
  if (!zone || (rateId !== "new" && !rate)) return <Gone title="A price" />;
  return <Rate key={rateId} p={profile} zone={zone} was={rate} />;
}
function Rate({ p, zone, was }: { p: any; zone: any; was?: any }) {
  const ph = usePh(), { keep, busy } = useKeepProfile(), [done, setDone] = useState(false), [problem, setProblem] = useState("");
  const [start] = useState<any>(() => was || newRate()), [r, setR] = useState<any>(start), t = r.type || "flat", priced = t !== "free" && t !== "pickup";
  useSettingsDirty("phone-post-rate", JSON.stringify(r) !== JSON.stringify(start) && !done && !busy);
  const v: Values = { ...Object.fromEntries([...NUMBERS, "name", "deliveryDays"].map((k) => [k, text(r[k])])), type: t, enabled: r.enabled === false ? "" : "1" };
  const set = (k: string, x: string) => { setProblem(""); setR((o: any) => ({ ...o, [k]: k === "enabled" ? x === "1" : NUMBERS.includes(k) ? digits(x) : x })); };
  const leave = () => { setDone(true); window.setTimeout(ph.back, 0); };
  const save = () => {
    if (!r.name.trim()) { setProblem("Give this price a name."); return; }
    const wrong = rateIssues(r); if (wrong.length) { setProblem(`The ${wrong[0]}.`); return; }
    void keep(withRate(p, zone.id, r), "Saved", leave);
  };
  const more = () => was && ph.openSheet({ title: was.name, node: <InSheet><List>
    <Row lo icon="layers" t="Make a copy" next={false} onClick={() => ph.closeSheet(() => { void keep(withRateCopy(p, zone.id, was), "Copied", leave); })} />
    <Row lo bad icon="bin" t="Delete it" onClick={() => ph.setSheet({ title: `Delete ${was.name}?`, node: <Sure danger yes="Delete it" text={`Readers in ${zone.name} can't choose it any more.`} run={() => ph.closeSheet(() => { void keep(withoutRate(p, zone.id, was.id), "Deleted", leave); })} /> })} />
  </List></InSheet> });
  const ways = [...RATE_TYPES.map((x) => x.id), ...(t === "pickup" ? ["pickup"] : [])].map((x) => [x, WAY[x]] as [string, string]);
  return (
    <Screen top={<PageTop title={zone.name || "A price"} close={!was} right={was && <Round n="dots" label="More for this price" onClick={() => more()} />} />} foot={<div className="grow">{problem && <p className="bad b6" role="alert">{problem}</p>}<Btn k full busy={busy} disabled={!ph.online} onClick={save}>{was ? "Save" : "Add this price"}</Btn></div>}>
      <Fields v={v} set={set} fields={[{ id: "name", label: "Name", placeholder: "Standard" }, { id: "type", label: "Worked out by", kind: "pick", options: ways, hint: RATE_TYPES.find((x) => x.id === t)?.help }]} />
      {priced && <div className="pair"><Fields v={v} set={set} fields={[
        { id: "base", label: t === "flat" ? "First book, CA$" : t === "order" ? "Price, CA$" : "To start, CA$", kind: "money" },
        t === "flat" && { id: "additional", label: "Each extra, CA$", kind: "money" }, t === "weight" && { id: "perKg", label: "Each kg, CA$", kind: "money" }, t === "percent" && { id: "percent", label: "Percent of books", kind: "money" },
        { id: "handlingFee", label: "Packing, CA$", kind: "money", placeholder: "0" }, { id: "freeOver", label: "Free over, CA$", kind: "money", placeholder: "Never" },
      ]} /></div>}
      <Fields v={v} set={set} fields={[{ id: "deliveryDays", label: t === "pickup" ? "Ready in, days" : "Days on the way", placeholder: "3-7", hint: t === "pickup" ? undefined : "Only if the carrier gives one." }]} />
      <Sec title="Only when" />
      <div className="pair"><Fields v={v} set={set} fields={[{ id: "minPrice", label: "Order from, CA$", kind: "money" }, { id: "maxPrice", label: "Up to, CA$", kind: "money" }, { id: "minWeight", label: "Weight from, g", kind: "number" }, { id: "maxWeight", label: "Up to, g", kind: "number" }, { id: "minItems", label: "Books from", kind: "number" }, { id: "maxItems", label: "Up to", kind: "number" }]} /></div>
      <p className="quiet">Left empty, it is always offered.</p>
      <List><Fields v={v} set={set} fields={[{ id: "enabled", label: "Offer it at checkout", kind: "switch" }]} /></List>
    </Screen>
  );
}

/* ── Try it ────────────────────────────────────────────────────────── */

export function PostageTry({ arg }: { arg: string }) {
  const { data, failed, again } = useProfiles(), [v, setV] = useState<Values>({ country: "Canada", total: "40", count: "1", grams: "", profile: arg || GENERAL });
  if (!data) return <Hold title="Try it" failed={failed} again={again} />;
  const p = data.find((x) => x.id === v.profile) || data[0], qty = Math.max(1, Number(v.count) || 1), each = (Number(v.total) || 0) / qty;
  const quotes = p ? quoteShipping([{ price: each, quantity: qty, shippingProfileId: p.id, weightGrams: v.grams === "" ? null : (Number(v.grams) || 0) / qty }], { country: v.country }, [p]).filter((q: any) => q.type !== "pickup") : [];
  return (
    <Screen top={<PageTop title="Try it" />}>
      <Fields v={{ ...v, profile: p?.id || "" }} set={(k, x) => setV((o) => ({ ...o, [k]: ["total", "count", "grams"].includes(k) ? digits(x) : x }))} fields={[{ id: "country", label: "Going to", kind: "pick", options: COUNTRIES.map((c) => [c.name, c.name] as [string, string]) }, data.length > 1 && { id: "profile", label: "Books on", kind: "pick", options: data.map((x) => [x.id, x.name] as [string, string]) }]} />
      <div className="pair"><Fields v={v} set={(k, x) => setV((o) => ({ ...o, [k]: digits(x) }))} fields={[{ id: "total", label: "Order, CA$", kind: "money" }, { id: "count", label: "Books", kind: "number" }]} /></div>
      <Fields v={v} set={(k, x) => setV((o) => ({ ...o, [k]: digits(x) }))} fields={[{ id: "grams", label: "Weight in all, grams", kind: "number", placeholder: "Worked out" }]} />
      <Sec title="They would see" />
      {quotes.length ? <List>{quotes.map((q: any) => <Row key={`${q.id}${q.name}`} icon="truck" t={q.name} d={q.deliveryDays ? `${q.deliveryDays} days` : undefined} end={<b className="num">{cad(q.price)}</b>} />)}</List> : <Say tone="hot" icon="alert">Nothing. This reader couldn't check out.</Say>}
    </Screen>
  );
}

/* ── Labels and live prices ────────────────────────────────────────── */

export const useBoxes = () => useLoad<ParcelPreset[]>("boxes", async () => ((await adminApi.getParcelPresets()) || []) as ParcelPreset[]);
const sizeOf = (p: Partial<Parcel>) => `${[p.length, p.width, p.height].map((n) => n || "?").join(" × ")} ${p.distance_unit || "in"}`;
const saveLive = async (ph: PhoneApp, put: (v: any) => void, config: any, next: { on?: boolean; countries?: string[]; extra?: { enabled: boolean; amount: number } }, said: string) => {
  const on = next.on ?? config.dynamicRatesEnabled === true, countries = next.countries ?? (config.dynamicRateCountries || []);
  try { const r = await adminApi.setShippoDynamicRates(on, countries, next.extra); put({ ...config, dynamicRatesEnabled: on, dynamicRateCountries: countries, ...(next.extra ? { liveRateExtra: r?.liveRateExtra || next.extra } : {}) }); ph.toast(said); return true; }
  catch (e) { ph.toast(plainError(e, "That didn't save"), { bad: true }); return false; }
};
export function Labels() {
  const ph = usePh(), { data: c, failed, again, put } = useShippo(), { data: boxes } = useBoxes(), [busy, setBusy] = useState(false), [extra, setExtra] = useState({ on: false, amount: "" });
  const saved = c?.liveRateExtra || { enabled: false, amount: 0 };
  useEffect(() => { setExtra({ on: saved.enabled === true, amount: saved.amount ? Number(saved.amount).toFixed(2) : "1.00" }); }, [saved.enabled, saved.amount]);
  const mine = <><Sec title="Your boxes" action="Add" onAction={() => ph.go(at("box", "new"))} />
    {boxes?.length ? <List>{boxes.map((b) => <Row key={b.name} icon="box" t={b.name} d={sizeOf(b.parcel)} onClick={() => ph.go(at("box", b.name))} />)}</List> : <p className="quiet">{boxes ? "None yet. Save the sizes you use, and pick one when you pack." : "Loading"}</p>}</>;
  if (!c) return <Screen top={<PageTop title="Labels and live prices" />}>{failed ? <Failed what="Shippo" retry={() => { void again(); }} /> : <Waiting label="Asking Shippo" />}{mine}</Screen>;
  const live = async (next: Parameters<typeof saveLive>[3], said: string) => { setBusy(true); await saveLive(ph, put, c, next, said); setBusy(false); };
  const countries: string[] = c.dynamicRateCountries || [], amount = Number(extra.amount), wrong = extra.amount.trim() === "" || !Number.isFinite(amount) || amount < 0 || amount > MAX_LIVE_RATE_EXTRA;
  const changed = extra.on !== (saved.enabled === true) || (!wrong && Math.round(amount * 100) !== Math.round((Number(saved.amount) || 0) * 100) && extra.on);
  return (
    <Screen top={<PageTop title="Labels and live prices" />} foot={c.configured && c.dynamicRatesEnabled && changed ? <Btn k w busy={busy} disabled={wrong && extra.on} onClick={() => { void live({ extra: { enabled: extra.on, amount: wrong ? 0 : Math.round(amount * 100) / 100 } }, extra.on ? `Live prices now include CA$${amount.toFixed(2)} more` : "Live prices are the carrier's own"); }}>Save the extra</Btn> : undefined}>
      <Big title={!c.configured ? "Shippo isn't connected" : c.mode === "test" ? "On a test key" : "Labels work"} sub={!c.configured ? "You can still sell with your own prices. Labels are bought elsewhere." : c.mode === "test" ? "Test labels have no postage on them." : `Shippo, with the key ending ${c.lastFour}`} />
      {carrierIssues(c).map((i) => <Say key={i.id} tone="hot" icon="alert"><b className="blk">{i.label}</b>{i.detail}</Say>)}
      <List><Row icon="key" t={c.configured ? "Change the Shippo key" : "Connect Shippo"} d="On the whole settings page" onClick={() => ph.go(full("settings/shipping/carrier"))} /><Row icon="pin" t="Finding an address at checkout" d="On the whole settings page" onClick={() => ph.go(full("settings/shipping/carrier"))} /></List>
      {mine}
      {c.configured && <><Sec title="Live prices at checkout" />
        <List><Toggle t="Use the carrier's own prices" d="For the places you choose" on={c.dynamicRatesEnabled === true} busy={busy} onChange={(on) => { void live({ on }, on ? "Live prices are on" : "Live prices are off"); }} />
          {c.dynamicRatesEnabled && <Row lo wrap icon="globe" t={countries.length ? many(countries.length, "place") : "No places yet"} d={countries.length ? countries.slice(0, 6).map(countryName).join(", ") + (countries.length > 6 ? ` and ${countries.length - 6} more` : "") : "Everyone gets your own prices"} onClick={() => pickMany(ph, { title: "Live prices in", items: COUNTRIES.map((x) => ({ id: x.code, t: x.name, d: x.continent, words: x.code })), start: countries, onDone: (ids) => { void live({ on: true, countries: ids }, "Saved"); } })} />}
          {c.dynamicRatesEnabled && <Toggle t="Add a little to each" d="Readers pay it on top. Your labels don't" on={extra.on} onChange={(on) => setExtra((o) => ({ ...o, on }))} />}</List>
        {c.dynamicRatesEnabled && extra.on && <Fields v={{ a: extra.amount }} set={(_, x) => setExtra((o) => ({ ...o, amount: digits(x) }))} wrong={{ a: wrong ? `From 0 to ${MAX_LIVE_RATE_EXTRA}.` : undefined }} fields={[{ id: "a", label: "How much, CA$ an order", kind: "money" }]} />}</>}
    </Screen>
  );
}

/** A box you use often. Its weight isn't kept: that comes from the books in each order. */
export function Box({ arg }: { arg: string }) {
  const { data, failed, again } = useBoxes(), was = data?.find((b) => b.name === arg);
  if (!data) return <Hold title="A box" failed={failed} again={again} />;
  if (arg !== "new" && !was) return <Gone title="A box" />;
  return <BoxForm key={arg} all={data} was={was} />;
}
function BoxForm({ all, was }: { all: ParcelPreset[]; was?: ParcelPreset }) {
  const ph = usePh(), { put } = useBoxes(), [start] = useState<Values>(() => ({ name: was?.name || "", length: text(was?.parcel.length), width: text(was?.parcel.width), height: text(was?.parcel.height), unit: was?.parcel.distance_unit || "in" })), [v, setV] = useState<Values>(start), [busy, setBusy] = useState(false), [done, setDone] = useState(false), [problem, setProblem] = useState("");
  const dirty = JSON.stringify(v) !== JSON.stringify(start);
  useSettingsDirty("phone-box", dirty && !busy && !done);
  const write = async (next: ParcelPreset[], said: string) => { setBusy(true); try { await adminApi.saveParcelPresets(next); put(next); setDone(true); ph.toast(said); return true; } catch (e) { setProblem(plainError(e, "That didn't save")); return false; } finally { setBusy(false); } };
  const save = async () => {
    const name = v.name.trim().slice(0, 60); if (!name) { setProblem("Give the box a name."); return; }
    if (all.some((b) => b.name === name && b !== was)) { setProblem("You already have a box with that name."); return; }
    if (![v.length, v.width, v.height].every((n) => Number(n) > 0)) { setProblem("Fill in all three sides."); return; }
    if (!was && all.length >= 30) { setProblem("You can keep 30 boxes. Delete one first."); return; }
    const box: ParcelPreset = { name, parcel: { ...was?.parcel, length: v.length, width: v.width, height: v.height, distance_unit: v.unit } };
    if (await write(was ? all.map((b) => (b === was ? box : b)) : [...all, box], "Saved")) window.setTimeout(ph.back, 0);
  };
  const remove = () => ph.openSheet({ title: `Delete ${was!.name}?`, node: <Sure danger yes="Delete it" text="You can't pick it when you pack any more." run={async () => { if (await write(all.filter((b) => b !== was), "Deleted")) ph.closeSheet(() => window.setTimeout(ph.back, 0)); }} /> });
  return (
    <Screen top={<PageTop title={was ? "A box" : "New box"} close={!was} right={was && <Round n="bin" label="Delete it" onClick={remove} />} />} foot={<div className="grow">{problem && <p className="bad b6" role="alert">{problem}</p>}<Btn k full busy={busy} disabled={!ph.online || (!!was && !dirty)} onClick={() => { void save(); }}>Save</Btn></div>}>
      <div className="card boxpic"><span>{sizeOf({ ...v, distance_unit: v.unit } as Partial<Parcel>)}</span></div>
      <Fields v={v} set={(k, x) => { setProblem(""); setV((o) => ({ ...o, [k]: k === "name" || k === "unit" ? x : digits(x) })); }} fields={[{ id: "name", label: "Name", placeholder: "One book" }, { id: "length", label: "Length", kind: "money" }, { id: "width", label: "Width", kind: "money" }, { id: "height", label: "Height", kind: "money" }, { id: "unit", label: "Measured in", kind: "pick", options: [["in", "Inches"], ["cm", "Centimetres"]], hint: "The weight comes from the books in each order." }]} />
    </Screen>
  );
}
