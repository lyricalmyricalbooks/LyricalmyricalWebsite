// Discounts: every code and every offer that applies by itself, drawn as the coupon a reader gets.
import { useEffect, useMemo, useState } from "react";
import { adminApi } from "../api";
import { discountState } from "../discountState";
import { discountPerformance, duplicateDiscount, perfKey } from "../discountPerformance";
import { discountPayload, draftFrom, EMPTY_DISCOUNT, validateDiscountDraft } from "../discountValidation";
import { saveDiscountBatch, shareLinkFor } from "../discountActions";
import { batchCodes, cleanPrefix, MAX_BATCH, randomCode } from "../discountCodes";
import { describeDiscount } from "../discountDescribe";
import { discountCategoryChoices } from "../../features/site/discountCategories";
import { getOrdersCached } from "../ordersCache";
import { useSettingsDirty } from "../settingsDirty";
import { plainError } from "../plainError";
import { copyText } from "../clipboard";
import { Big, Btn, Chips, Clear, Failed, Fields, FindBox, Gap, InSheet, List, Nums, PageTop, Pill, Round, Row, Say, Screen, Sec, Sure, Toggle, Waiting, cx, usePh, type Field } from "./kit";
import { pickMany, pickOne } from "./pickers";
import { useBooks } from "./phoneData";
import { useLoad } from "./useLoad";
import { cad0, many } from "./orderWork";
import { at } from "./phoneRoute";

const auto = (d: any) => d?.method === "automatic";
const nameOf = (d: any) => (auto(d) ? d.title || "Automatic offer" : d.code);
const STATE: Record<string, string> = { active: "On", scheduled: "Coming", paused: "Paused", expired: "Over", exhausted: "Used up" };
const wordsFor = (d: any) => { const s = discountState(d); return s.key === "scheduled" ? s.label : STATE[s.key]; };
const useDiscounts = () => useLoad<any[]>("discounts", () => adminApi.getDiscounts());
/** What each one earned, from every paid order. Left out while it loads, or if it can't. */
function useEarned() {
  const [orders, setOrders] = useState<any[]>([]);
  useEffect(() => { getOrdersCached({ scope: "all" }).then(setOrders).catch(() => {}); }, []);
  return useMemo(() => discountPerformance(orders), [orders]);
}

export function Discounts() {
  const ph = usePh(), { data, failed, again } = useDiscounts(), { books } = useBooks(), earned = useEarned();
  const [show, setShow] = useState("all"), [q, setQ] = useState("");
  const words = q.trim().toLowerCase(), all = data || [];
  const count = (k: string) => all.filter((d) => discountState(d).key === k).length;
  const list = all.filter((d) => (show === "all" || discountState(d).key === show || (show === "expired" && discountState(d).key === "exhausted")) && (!words || `${d.code || ""} ${d.title || ""} ${d.description || ""}`.toLowerCase().includes(words)));
  return (
    <Screen top={<PageTop title="Discounts" />} foot={<Btn k w icon="plus" onClick={() => ph.go(at("discount-edit", "new"))}>New discount</Btn>}>
      {failed ? <Failed what="Your discounts" retry={() => { void again(); }} /> : !data ? <Waiting label="Loading your discounts" /> : !all.length ? <Clear title="No discounts yet" sub="Make a code, or an offer that applies by itself." /> : <>
        {all.length > 6 && <FindBox label="Code or words" value={q} onChange={setQ} />}
        <Chips label="Which discounts" value={show} onChange={setShow} items={[["all", "All"], ["active", "On", count("active")], ["scheduled", "Coming", count("scheduled")], ["paused", "Paused", count("paused")], ["expired", "Over", count("expired") + count("exhausted")]]} />
        {list.map((d) => { const k = discountState(d).key, p = earned.get(perfKey(d)); return (
          <button type="button" key={d.id} className={cx("card coup", k !== "active" && "dim")} onClick={() => ph.go(at("discount", d.id))}>
            <span className="between"><b>{nameOf(d)}</b><Pill tone={k === "active" ? "m" : undefined}>{wordsFor(d)}</Pill></span>
            <span className="sm blk">{describeDiscount(d, books)}</span>
            <span className="cut" />
            <span className="sm between"><span>{d.usageCount || 0}{d.usageLimit ? ` of ${d.usageLimit}` : ""} used</span>{!!p?.orders && <span>{cad0(p.revenue)} in sales</span>}</span>
          </button>); })}
        {!list.length && <p className="quiet">None here.</p>}
        <Say>One discount per order. A typed code wins over an offer that applies by itself; between offers, the biggest saving wins.</Say>
      </>}
    </Screen>
  );
}

export function Discount({ arg }: { arg: string }) {
  const ph = usePh(), { data, failed, again } = useDiscounts(), { books } = useBooks(), earned = useEarned();
  const [busy, setBusy] = useState(false);
  const d = data?.find((x) => x.id === arg);
  if (!d) return <Screen top={<PageTop title="Discount" />}>{failed ? <Failed what="This discount" retry={() => { void again(); }} /> : data ? <Big title="Not here" sub="It was deleted." /> : <Waiting />}</Screen>;
  const p = earned.get(perfKey(d)), state = discountState(d).key, on = d.isActive !== false && !!d.isActive;
  const flip = async () => { setBusy(true); try { await adminApi.updateDiscount(d.id, { isActive: !on }); await again(); ph.toast(on ? "Paused. Checkout refuses it now" : "It's on"); } catch (e) { ph.toast(plainError(e, "That didn't save"), { bad: true }); } finally { setBusy(false); } };
  const more = () => ph.openSheet({ title: nameOf(d), node: <InSheet><List>
    {!auto(d) && <Row lo icon="copy" t="Copy the code" next={false} onClick={() => { void copyText(d.code); ph.closeSheet(); }} />}
    <Row lo icon="layers" t="Make another like it" onClick={() => ph.go(at("discount-edit", `like:${d.id}`))} />
    <Row lo bad icon="bin" t="Delete it" onClick={() => ph.setSheet({ title: "Delete this discount?", node: <Sure danger yes="Delete it" text={`${nameOf(d)} stops working straight away. Orders that used it stay as they are. Pause it instead if you may want it again.`} run={async () => { try { await adminApi.deleteDiscount(d.id); await again(); ph.closeSheet(() => { ph.toast("Deleted"); ph.back(); }); } catch (e) { ph.closeSheet(() => ph.toast(plainError(e, "Couldn't delete it"), { bad: true })); } }} /> })} />
  </List></InSheet> });
  return (
    <Screen top={<PageTop title="Discount" right={<Round n="dots" label="More for this discount" onClick={more} />} />} foot={<><Btn busy={busy} onClick={() => { void flip(); }}>{on ? "Pause" : "Turn on"}</Btn><Btn k w onClick={() => ph.go(at("discount-edit", d.id))}>Change it</Btn></>}>
      <Big title={nameOf(d)} sub={describeDiscount(d, books)} />
      <Nums items={[[d.usageCount || 0, d.usageLimit ? `of ${d.usageLimit} used` : "used"], [cad0(p?.revenue), "in sales"], [cad0(p?.discountGiven), "given away"]]} />
      {state !== "active" && <><Gap /><Say tone={state === "scheduled" ? undefined : "hot"} icon="clock">{state === "scheduled" ? `${wordsFor(d)}. Before that, checkout says it isn't valid yet.` : state === "paused" ? "It's paused, so checkout refuses it." : state === "expired" ? "Its last day has passed. Change the date to use it again." : "It has been used as often as you allowed."}</Say></>}
      {!auto(d) && <><Gap /><List><Row icon="link" wrap t="A link that fills it in" d={shareLinkFor(d.code).replace(/^https?:\/\//, "")} end={<span className="b6">Copy</span>} next={false} onClick={() => { void copyText(shareLinkFor(d.code), "Link"); }} />
        {typeof navigator !== "undefined" && "share" in navigator && <Row lo icon="send" t="Send the link" onClick={() => { navigator.share({ title: d.code, url: shareLinkFor(d.code) }).catch(() => {}); }} />}</List></>}
      {d.description && <><Sec title="Your note" /><div className="card pre">{d.description}</div></>}
    </Screen>
  );
}

const TYPES: Array<[string, string]> = [["percentage", "Percent off"], ["fixed", "An amount off"], ["freeship", "Free postage"], ["bogo", "Buy some, get some"], ["tiered", "More off, the more they spend"]];
const text = (v: unknown) => (v == null ? "" : String(v));
/** A new one ("new"), a copy ("like:<id>") or one to change ("<id>"). */
export function DiscountEdit({ arg }: { arg: string }) {
  const { data, failed, again } = useDiscounts();
  const id = arg.replace(/^like:/, ""), from = data?.find((d) => d.id === id);
  if (arg !== "new" && !from) return <Screen top={<PageTop title="Discount" />}>{failed ? <Failed what="This discount" retry={() => { void again(); }} /> : data ? <Big title="Not here" sub="It was deleted." /> : <Waiting />}</Screen>;
  const start = arg === "new" ? { ...EMPTY_DISCOUNT, value: 15 } : arg.startsWith("like:") ? draftFrom(duplicateDiscount(from, (data || []).filter((d) => !auto(d)).map((d) => d.code)), EMPTY_DISCOUNT) : draftFrom(from, EMPTY_DISCOUNT);
  return <Editor key={arg} start={start} was={arg === "new" || arg.startsWith("like:") ? null : from} others={(data || []).filter((d) => d.id !== (arg.startsWith("like:") ? "" : id) && !auto(d)).map((d) => d.code)} saved={again} />;
}

function Editor({ start, was, others, saved }: { start: any; was: any | null; others: string[]; saved: () => Promise<unknown> }) {
  const ph = usePh(), { books } = useBooks();
  const [form, setForm] = useState<any>(start), [several, setSeveral] = useState({ on: false, count: "10", prefix: "" });
  const [wrong, setWrong] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  const [cats, setCats] = useState<any[]>([]);
  useEffect(() => { adminApi.getPublicSettings().then((s: any) => setCats(Array.isArray(s?.design?.categories) ? s.design.categories : [])).catch(() => {}); }, []);
  useSettingsDirty("phone-discount", !done && (several.on || JSON.stringify(form) !== JSON.stringify(start)));
  const set = (k: string, v: any) => { setWrong({}); setForm((f: any) => ({ ...f, [k]: v })); };
  const own = auto(form), many_ = several.on && !was && !own, gift = books.find((b) => b.id === form.giftBookId);
  const save = async () => {
    const bad = validateDiscountDraft(many_ ? { ...form, code: randomCode(several.prefix), usageLimit: "" } : form, undefined, others, gift, was ? String(was.expiryDate || "") : "") as Record<string, string>;
    const n = Number(several.count); if (many_ && !(Number.isInteger(n) && n >= 1 && n <= MAX_BATCH)) bad.batch = `Between 1 and ${MAX_BATCH}.`;
    setWrong(bad);
    if (Object.keys(bad).length) { ph.toast(Object.values(bad)[0], { bad: true }); return; }
    setBusy(true);
    try {
      const data = discountPayload(form);
      if (many_) {
        const r = await saveDiscountBatch({ ...data, usageLimit: 1 }, batchCodes(several.prefix, n, others), books);
        if (!r.created.length) throw r.why || new Error("No codes could be made.");
        setDone(true); await saved();
        ph.toast(r.failed ? `${r.created.length} made, ${r.failed} didn't work. Make the rest again` : `${many(r.created.length, "code")} made, and downloaded as a list`, { bad: !!r.failed });
      } else {
        if (was) await adminApi.updateDiscount(was.id, { ...data, id: was.id }); else await adminApi.saveDiscount(data);
        setDone(true); await saved(); ph.toast(was ? "Saved" : own ? "The offer is made" : `${data.code} is made`);
      }
      window.setTimeout(ph.back, 0);
    } catch (e) { ph.toast(plainError(e, "That didn't save"), { bad: true }); } finally { setBusy(false); }
  };
  const num = (k: string, label: string, hint?: string, kind: "number" | "money" = "number"): Field => ({ id: k, label, kind, hint, placeholder: "No limit" });
  const v = { ...Object.fromEntries(Object.entries(form).map(([k, x]) => [k, text(x)])), onePerCustomer: form.onePerCustomer ? "1" : "", isActive: form.isActive ? "1" : "" };
  const put = (k: string, x: string) => set(k, k === "onePerCustomer" || k === "isActive" ? x === "1" : k === "code" ? x.toUpperCase() : x);
  const tier = (i: number, p: any) => set("tiers", (form.tiers || []).map((t: any, n: number) => (n === i ? { ...t, ...p } : t)));
  const shown = own ? form.title || "Applies by itself" : many_ ? `${Number(several.count) || 0} one-use codes` : form.code || "YOUR-CODE";
  const part = form.appliesTo === "products" ? many((form.selectedProducts || []).length, "book") : form.appliesTo === "categories" ? many((form.selectedCategories || []).length, "category", "categories") : "Everything";
  return (
    <Screen top={<PageTop close title={was ? "Change it" : "New discount"} />} foot={<Btn k w busy={busy} disabled={!ph.online} onClick={() => { void save(); }}>{was ? "Save" : own ? "Make the offer" : many_ ? `Make ${Number(several.count) || 0} codes` : "Make the code"}</Btn>}>
      <div className="card coup" aria-live="polite"><b>{shown}</b><span className="sm blk">{describeDiscount(form, books)}</span></div>
      <Chips label="How it is used" value={own ? "auto" : many_ ? "many" : "code"} items={was ? [["code", "A code"], ["auto", "By itself"]] : [["code", "A code"], ["auto", "By itself"], ["many", "Many codes"]]}
        onChange={(k) => { setWrong({}); setSeveral((s) => ({ ...s, on: k === "many" })); setForm((f: any) => ({ ...f, method: k === "auto" ? "automatic" : "code", ...(k !== "auto" && f.type === "gift" ? { type: "percentage" } : {}) })); }} />
      <Fields v={{ ...v, ...several, on: "" }} wrong={{ ...wrong, count: wrong.batch }} set={(k, x) => (k === "count" || k === "prefix" ? setSeveral((s) => ({ ...s, [k]: k === "prefix" ? x.toUpperCase() : x })) : put(k, x))} fields={[
        own && { id: "title", label: "What readers see", max: 60, placeholder: "Winter offer" },
        many_ && { id: "count", label: "How many", kind: "number", hint: `Up to ${MAX_BATCH}. Each works once. A list of them downloads.` },
        many_ && { id: "prefix", label: "They start with", max: 20, placeholder: "FAIR", hint: `Like ${cleanPrefix(several.prefix) ? `${cleanPrefix(several.prefix)}-` : ""}7KQ2MX` },
        !own && !many_ && { id: "code", label: "The code", placeholder: "WINTER20" },
        { id: "type", label: "What it does", kind: "pick", options: own ? [...TYPES, ["gift", "A free book with the order"]] : TYPES },
        form.type === "percentage" && { id: "value", label: "Percent off", kind: "number" }, form.type === "fixed" && { id: "value", label: "Dollars off", kind: "money" },
        form.type === "bogo" && { id: "buyQuantity", label: "When they buy", kind: "number" }, form.type === "bogo" && { id: "getQuantity", label: "They get", kind: "number" }, form.type === "bogo" && { id: "getDiscountValue", label: "Percent off those", kind: "number", hint: wrong.bogo || "100 makes them free" },
      ]} />
      {form.type === "tiered" && <>{(form.tiers || []).map((t: any, i: number) => <div key={i} className="fld two"><label className="fld grow"><span>Spend, CA$</span><input inputMode="decimal" value={text(t.minSpend)} onChange={(e) => tier(i, { minSpend: parseFloat(e.target.value) || 0 })} /></label><label className="fld grow"><span>Take off</span><input inputMode="decimal" value={text(t.value)} onChange={(e) => tier(i, { value: parseFloat(e.target.value) || 0 })} /></label><label className="fld grow"><span>In</span><select value={t.type} onChange={(e) => tier(i, { type: e.target.value })}><option value="percentage">%</option><option value="fixed">CA$</option></select></label></div>)}
        {wrong.tiers && <p className="bad b6" role="alert">{wrong.tiers}</p>}
        <div className="acts">{(form.tiers || []).length < 3 && <Btn s w onClick={() => set("tiers", [...(form.tiers || []), { minSpend: 0, value: 0, type: "percentage" }])}>Add a step</Btn>}{(form.tiers || []).length > 1 && <Btn s w onClick={() => set("tiers", form.tiers.slice(0, -1))}>Remove the last</Btn>}</div></>}
      {form.type === "gift" && <List>
        <Row icon="gift" wrap t={gift?.title || "Choose the free book"} d={wrong.gift || (gift && gift.status !== "published" ? "It isn't on your site, so nobody gets it yet" : "It comes off that book's stock")} onClick={() => pickOne(ph, { title: "The free book", items: books.filter((b) => b.productType !== "giftCard" && !(b.bundleItems || []).length).map((b) => ({ id: b.id, t: b.title, d: b.status === "published" ? "" : "Not on your site" })), onDone: (id) => setForm((f: any) => ({ ...f, giftBookId: id, giftVariantId: "" })) })} />
        {(gift?.variants || []).length > 0 && <Row lo icon="layers" t={(gift.variants.find((x: any) => x.id === form.giftVariantId)?.name) || "Choose the edition"} onClick={() => pickOne(ph, { title: "Which edition", items: gift.variants.map((x: any) => ({ id: x.id, t: x.name || "Edition" })), onDone: (id) => set("giftVariantId", id) })} />}</List>}
      <Sec title="What it's for" />
      <Chips label="What it is for" value={form.appliesTo} items={[["all", "Everything"], ["products", "Some books"], ["categories", "Categories"]]} onChange={(k) => set("appliesTo", k)} />
      {form.appliesTo !== "all" && <List><Row icon="books" t={part} d={wrong.applies} onClick={() => (form.appliesTo === "products"
        ? pickMany(ph, { title: "Which books", items: books.map((b) => ({ id: b.id, t: b.title, words: b.isbn })), start: form.selectedProducts || [], onDone: (ids) => set("selectedProducts", ids) })
        : pickMany(ph, { title: "Which categories", empty: "Your shop has no categories yet. Add them in the page editor, under Menus.", items: discountCategoryChoices(cats, form.selectedCategories || []).map((c: any) => ({ id: c.name, t: c.name, d: c.parent ? `In ${c.parent}` : c.missing ? "No longer a category" : "" })), start: form.selectedCategories || [], onDone: (ids) => set("selectedCategories", ids) }))} /></List>}
      <Sec title="When, and how often" />
      <div className="fld two"><div className="grow"><Fields v={v} set={put} wrong={wrong} fields={[{ id: "startDate", label: "First day", kind: "date" }]} /></div><div className="grow"><Fields v={v} set={put} wrong={wrong} fields={[{ id: "expiryDate", label: "Last day", kind: "date" }]} /></div></div>
      <Fields v={v} set={put} wrong={wrong} fields={[num("minOrderAmount", "Smallest order, CA$", "", "money"), num("minQuantity", "Fewest books"), form.type !== "freeship" && form.type !== "gift" && num("maxDiscountAmount", "Most it can take off, CA$", "", "money"), !many_ && num("usageLimit", "How often it can be used, in all")]} />
      <List>{!own && <Toggle t="Once per reader" on={!!form.onePerCustomer} onChange={(x) => set("onePerCustomer", x)} />}<Toggle t="It's on" d={form.isActive ? undefined : "Checkout refuses it until you turn it on"} on={!!form.isActive} onChange={(x) => set("isActive", x)} /></List>
      {!own && <><Sec title="Only for some people" /><Fields v={v} set={put} wrong={wrong} fields={[{ id: "allowedEmailDomains", label: "Emails that end in", placeholder: ".edu, student.ca", hint: "With a comma between them. Empty is everyone." }, { id: "allowedCustomerEmails", label: "These people", kind: "long", rows: 2, placeholder: "ana@example.com", hint: "Their emails, with a comma between them." }]} /></>}
      <Fields v={v} set={put} fields={[{ id: "description", label: "Your note", hint: "Only you see it." }]} />
    </Screen>
  );
}
