// Gift cards: what is still to spend, and each card with its code, its history and everything you can do to it.
import { useMemo, useState } from "react";
import { adminApi } from "../api";
import { createdTime, dollarsToMinor, EMPTY_ISSUE, giftCardsCsv, giftCardStatus, historyAmount, historyLabel, historyTime, issuePayload, maskedCode, matchesGiftCard, MAYBE_DONE, outcomeUnknown } from "../giftCardsAdmin";
import { useSettingsDirty } from "../settingsDirty";
import { copyText } from "../clipboard";
import { Big, Btn, Chips, Clear, Failed, Fields, FindBox, Form, Gap, InSheet, KV, List, PageTop, Pill, Round, Row, Say, Screen, Sec, Sure, Waiting, cx, usePh } from "./kit";
import { useLoad } from "./useLoad";
import { dayWords, many } from "./orderWork";
import { at, orderAt } from "./phoneRoute";

const STATE: Record<string, string> = { active: "Active", used: "Used up", disabled: "Off", expired: "Expired", test: "Test" };
const money = (minor: unknown) => { const n = (Number(minor) || 0) / 100; return `CA$${n % 1 ? n.toFixed(2) : n.toLocaleString("en-CA")}`; };
const on = (t: number) => (t ? dayWords(new Date(t).toISOString()) : "");
const day = (d: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) ? dayWords(`${d}T12:00:00`) : "");
const useCards = () => useLoad<any[]>("gift-cards", async () => (await adminApi.getGiftCards()).sort((a: any, b: any) => createdTime(b) - createdTime(a)));
const who = (c: any) => c.recipientName || c.recipientEmail || "No name on it";

export function GiftCards() {
  const ph = usePh(), { data, failed, again } = useCards();
  const [show, setShow] = useState("active"), [q, setQ] = useState("");
  const all = useMemo(() => (data || []).map((c) => ({ c, k: giftCardStatus(c).key })), [data]);
  const live = all.filter((x) => x.k === "active"), left = live.reduce((n, x) => n + (Number(x.c.balanceMinor) || 0), 0);
  const list = all.filter((x) => (show === "all" || x.k === show) && matchesGiftCard(x.c, q)), count = (k: string) => all.filter((x) => x.k === k).length;
  const sold = all.filter((x) => x.k !== "test" && x.c.source === "order").reduce((n, x) => n + (Number(x.c.initialMinor) || 0), 0);
  const download = (full: boolean) => { try { const url = URL.createObjectURL(new Blob([giftCardsCsv(list.map((x) => x.c), { fullCodes: full })], { type: "text/csv;charset=utf-8" })), a = document.createElement("a"); a.href = url; a.download = `gift-cards${full ? "-full-codes" : ""}.csv`; a.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); ph.toast("Downloaded"); } catch { ph.toast("The file couldn't be made", { bad: true }); } };
  const more = () => ph.openSheet({ title: "Gift cards", node: <InSheet><List>
    <Row lo icon="doc" t="Download this list" d="Codes hidden, for your books" next={false} onClick={() => ph.closeSheet(() => download(false))} />
    <Row lo icon="key" t="Download with every code" onClick={() => ph.setSheet({ title: "With every code?", node: <Sure yes="Download" no="Not now" text="Anyone who gets this file can spend these cards. Keep it private, and delete it when you're done." run={() => ph.closeSheet(() => download(true))} /> })} /></List></InSheet> });
  return (
    <Screen top={<PageTop title="Gift cards" right={<Round n="dots" label="More" onClick={more} />} />} foot={<Btn k w icon="gift" onClick={() => ph.go(at("gift-new"))}>Make a gift card</Btn>}>
      {failed ? <Failed what="Your gift cards" retry={() => { void again(); }} /> : !data ? <Waiting label="Loading your gift cards" /> : !all.length ? <Clear title="No gift cards yet" sub="They come here when a reader buys one, or when you make one." /> : <>
        <Big title={money(left)} sub={`still to spend, on ${many(live.length, "card")}`} />
        {all.length > 6 && <FindBox label="Last 4, code or email" value={q} onChange={setQ} />}
        <Chips label="Which cards" value={show} onChange={setShow} items={[["active", "Active", live.length], ["used", "Used up", count("used")], ["disabled", "Off", count("disabled")], ["expired", "Expired", count("expired")], ["test", "Test", count("test")], ["all", "All"]]} />
        {list.slice(0, 60).map(({ c, k }) => (
          <button type="button" key={c.id} className={cx("card gft", k !== "active" && "dim")} onClick={() => ph.go(at("gift", c.id))}>
            <span className="between"><b className="big">{money(c.balanceMinor)}</b><span className="sm num">{maskedCode(c)}</span></span>
            <span className="b6 blk face">{who(c)}</span><span className="sm between"><span>{c.source === "order" ? "Bought in your shop" : "You made it"}, {on(createdTime(c))}</span><span>of {money(c.initialMinor)}</span></span>
          </button>))}
        {!list.length && <p className="quiet">None here.</p>}
        {sold > 0 && <><Gap /><KV rows={[["Sold in your shop, in all", money(sold)]]} /></>}
      </>}
    </Screen>
  );
}

export function GiftCard({ arg }: { arg: string }) {
  const ph = usePh(), { data, failed, again, put } = useCards();
  const [shown, setShown] = useState(false);
  const c = data?.find((x) => x.id === arg);
  if (!c) return <Screen top={<PageTop title="Gift card" />}>{failed ? <Failed what="This card" retry={() => { void again(); }} /> : data ? <Big title="Not here" sub="It may still be on its way. Look again in a moment." /> : <Waiting />}</Screen>;
  const k = giftCardStatus(c).key, history = [...(Array.isArray(c.history) ? c.history : [])].sort((a, b) => historyTime(b) - historyTime(a));
  const fresh = async () => { const one = await adminApi.getGiftCard(c.id).catch(() => null); if (one) put((data || []).map((x) => (x.id === c.id ? one : x))); else void again(); };
  /** Runs one server step; says so when it may have gone through without an answer. */
  const act = async (run: () => Promise<string>): Promise<string | void> => {
    try { const said = await run(); await fresh(); ph.closeSheet(() => ph.toast(said)); }
    catch (e: any) { return `${e?.message || "That didn't work."}${outcomeUnknown(e) ? ` ${MAYBE_DONE}` : ""}`; }
  };
  const adjust = () => ph.openSheet({ title: "Change the balance", node: <Form button="Change it" note={`It has ${money(c.balanceMinor)}. It never goes below zero.`} fields={[{ id: "amount", label: "Add, CA$", required: true, placeholder: "10", hint: "A minus takes money off, like -10." }, { id: "reason", label: "Why", required: true, max: 300, hint: "Kept with the card." }]}
    save={(v) => { const delta = dollarsToMinor(v.amount); if (!Number.isFinite(delta) || !delta) return "Type an amount, like 10 or -10."; return act(async () => { const r: any = await adminApi.giftCardAdmin("adjust", { id: c.id, deltaMinor: delta, reason: v.reason.trim() }); return r.clamped ? `Only ${money(Math.abs(r.appliedMinor || 0))} could be changed. It has ${money(r.balanceMinor)} now` : `It has ${money(r.balanceMinor)} now`; }); }} /> });
  const expiry = () => ph.openSheet({ title: "When it runs out", node: <Form button="Save" note={c.expiresOn ? `It works until ${day(c.expiresOn)}. Some provinces don't allow an earlier date.` : "It never runs out now."} start={{ date: String(c.expiresOn || "") }} fields={[{ id: "date", label: "Last day", kind: "date", hint: "Leave it empty to let it last for ever." }, { id: "reason", label: "Why", max: 300 }]}
    save={(v) => act(async () => { await adminApi.giftCardAdmin("setExpiry", { id: c.id, expiresOn: v.date, ...(v.reason.trim() ? { reason: v.reason.trim() } : {}) }); return v.date ? `It works until ${day(v.date)}` : "It lasts for ever now"; })} /> });
  const resend = () => ph.openSheet({ title: "Send it again", node: <Form button="Send it" note={c.recipientEmail ? `Goes to ${c.recipientEmail}, or to the address you type.` : undefined} fields={[{ id: "to", label: c.recipientEmail ? "Another address" : "Send it to", kind: "email" }]}
    save={(v) => { const to = v.to.trim().toLowerCase(); if (to ? !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to) : !c.recipientEmail) return "Type an email address."; return act(async () => { await adminApi.giftCardAdmin("resend", { id: c.id, ...(to ? { to } : {}) }); return `Sent to ${to || c.recipientEmail}`; }); }} /> });
  const off = () => ph.openSheet({ title: "Turn it off?", node: <Sure yes="Turn it off" text={`${maskedCode(c)} stops working until you turn it back on. Its ${money(c.balanceMinor)} is kept.`} run={() => turn(false)} /> });
  const turn = async (enabled: boolean) => { const bad = await act(async () => { await adminApi.giftCardAdmin("setEnabled", { id: c.id, enabled }); return enabled ? "It works again" : "It's off"; }); if (bad) ph.closeSheet(() => ph.toast(bad, { bad: true })); };
  return (
    <Screen top={<PageTop title={maskedCode(c)} />} foot={<><Btn onClick={resend}>Send again</Btn><Btn k w onClick={adjust}>Change the balance</Btn></>}>
      <div className={cx("card gft", k !== "active" && k !== "test" && "dim")}><span className="between"><b className="big">{money(c.balanceMinor)}</b><Pill>{STATE[k]}</Pill></span><span className="b6 blk face">{who(c)}</span><span className="sm between"><span>{c.expiresOn ? `Until ${day(c.expiresOn)}` : "Lasts for ever"}</span><span>of {money(c.initialMinor)}</span></span></div>
      {c.code && <List><Row icon="key" t={<span className="num">{shown ? c.code : maskedCode(c)}</span>} d={shown ? "Tap to copy it" : "Tap to see the code"} next={false} onClick={() => { if (shown) void copyText(c.code, "Code"); else setShown(true); }} /></List>}
      <Gap />
      <List>
        {c.recipientEmail && <Row lo icon="mail" t={c.recipientEmail} d={c.emailedAt ? `Sent ${dayWords(c.emailedAt)}` : "Not sent yet"} wrap />}
        {(c.senderName || c.purchaserEmail) && <Row lo icon="person" t={`From ${c.senderName || c.purchaserEmail}`} wrap />}
        {c.orderId && <Row lo icon="bag" t="The order it came from" onClick={() => ph.go(orderAt(c.orderId))} />}
        <Row lo icon="cal" t="When it runs out" end={c.expiresOn ? day(c.expiresOn) : "Never"} onClick={expiry} />
        {c.enabled === false ? <Row lo icon="check" t="Turn it back on" next={false} onClick={() => { void turn(true); }} /> : <Row lo bad icon="x" t="Turn it off" onClick={off} />}
      </List>
      {c.message && <><Sec title="Your message" /><div className="card pre">{c.message}</div></>}
      {c.note && <><Sec title="Your note" /><div className="card pre">{c.note}</div></>}
      <Sec title="What happened to it" />
      {history.length ? <List>{history.map((h, i) => <Row key={i} wrap t={historyLabel(h.type)} d={[on(historyTime(h)), h.reason].filter(Boolean).join(", ")} end={historyAmount(h) || undefined} onClick={h.orderId ? () => ph.go(orderAt(h.orderId)) : undefined} />)}</List> : <p className="quiet">Nothing yet.</p>}
    </Screen>
  );
}

export function GiftNew({ arg }: { arg: string }) {
  const ph = usePh(), { again } = useCards();
  const [v, setV] = useState<Record<string, string>>({ amount: EMPTY_ISSUE.amount, recipientName: "", recipientEmail: arg, message: "", expiresOn: "", note: "", sendEmail: "1" });
  const [problem, setProblem] = useState(""), [busy, setBusy] = useState(false), [locked, setLocked] = useState(false), [made, setMade] = useState<null | { code: string; sent: boolean; trouble?: string }>(null);
  useSettingsDirty("phone-gift", !made && !locked && !!(v.recipientName || v.message || v.note || v.recipientEmail !== arg));
  const minor = dollarsToMinor(v.amount) || 0;
  const make = async () => {
    const built = issuePayload({ amount: v.amount, recipientEmail: v.recipientEmail, recipientName: v.recipientName, message: v.message, expiresOn: v.expiresOn, note: v.note, sendEmail: v.sendEmail === "1" });
    if (built.ok === false) { setProblem(built.problems.join(" ")); return; }
    setBusy(true); setProblem("");
    try { const r: any = await adminApi.giftCardAdmin("issue", built.payload); setMade({ code: r.code || "", sent: !!built.payload.sendEmail && !r.emailError, trouble: r.emailError }); void again(); }
    catch (e: any) { const maybe = outcomeUnknown(e); if (maybe) { setLocked(true); void again(); } setProblem(`${e?.message || "The card couldn't be made."}${maybe ? ` ${MAYBE_DONE}` : ""}`); }
    finally { setBusy(false); }
  };
  if (made) return (
    <Screen top={<PageTop close title="" />} foot={<><Btn icon="copy" onClick={() => { void copyText(made.code, "Code"); }}>Copy</Btn><Btn k w onClick={ph.back}>Done</Btn></>}>
      <Big title={`${money(minor)} is ready`} sub={made.sent ? `The code went to ${v.recipientEmail.trim()}` : "Pass the code on yourself"} />
      <div className="card gft"><b className="big">{money(minor)}</b><span className="b6 blk face num wrapany">{made.code}</span><span className="sm">{v.recipientName || "Lyricalmyrical Books"}</span></div>
      {made.trouble && <Say tone="hot" icon="alert">The card is made, but its email didn't go: {made.trouble}</Say>}
    </Screen>
  );
  return (
    <Screen top={<PageTop close title="New gift card" />} foot={<Btn k w busy={busy} disabled={locked || !ph.online} onClick={() => { void make(); }}>{v.sendEmail === "1" && v.recipientEmail.trim() ? `Make it, and send it` : `Make ${money(minor)}`}</Btn>}>
      <div className="card gft"><b className="big">{money(minor)}</b><span className="b6 blk face">{v.recipientName || "For someone"}</span><span className="sm">{v.expiresOn ? `Until ${day(v.expiresOn)}` : "Lasts for ever"}</span></div>
      <Chips label="How much" value={["25", "50", "75", "100"].find((a) => a === v.amount) || ""} items={[["25", "CA$25"], ["50", "CA$50"], ["75", "CA$75"], ["100", "CA$100"]]} onChange={(a) => setV({ ...v, amount: a })} />
      {problem && <Say tone="hot" icon="alert">{problem}</Say>}
      <Fields v={v} set={(k, x) => { setProblem(""); setV((s) => ({ ...s, [k]: x })); }} fields={[
        { id: "amount", label: "Or type it, CA$", kind: "money" }, { id: "recipientName", label: "Who it's for", max: 100 }, { id: "recipientEmail", label: "Their email", kind: "email", max: 320 },
        { id: "message", label: "A few words for them", kind: "long", rows: 3, max: 300 }, { id: "sendEmail", label: "Email it to them", kind: "switch" }, { id: "expiresOn", label: "Last day", kind: "date", hint: "Empty lasts for ever. Some provinces don't allow an end date." }, { id: "note", label: "Your note", max: 500, hint: "Only you see it." }]} />
    </Screen>
  );
}
