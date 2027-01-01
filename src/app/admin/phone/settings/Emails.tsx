// The shop's emails: each one's switch, words and how it looks, who they come from, the ones sent to the owner, and what went out.
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { adminApi } from "../../api";
import { ALERTS, defaultTemplate, GROUP_LABELS, isDefaultTemplate, isSending, MAX_TRIES, ownWordsOf, plainName, readEmailLog, readEmailQueue, readEmailSettings, sendTestEmail, sentTemplate, TABS, TEMPLATE_IDS, type AlertKey, type EmailLogEntry, type LoadedEmails, type QueuedEmail } from "../../emailSettings";
import { compilePreviewHtml } from "../../emailPreview";
import { SLIP_HEADLINES } from "../../emailPreviewData";
import { fillSample, insertAt, PLACEHOLDERS, problemTemplates, SLIP_FIELDS, templateProblems, type SlipField } from "../../emailTemplateChecks";
import { safeLogoUrl } from "../../emailTheme";
import { clearWantedEmail, wantedEmail } from "../../emailFocus";
import { currentRows, emailLogBadge, emailLogDetail, needsAttention } from "../../emailLogDisplay";
import { emailFunction, lastGmailProblem } from "../../notificationApi";
import { senderOf, senderProblems, withSender, type Sender } from "../../senderSettings";
import type { NotificationSettings, TemplateKey } from "../../emailDefaults";
import { useSettingsDirty } from "../../settingsDirty";
import { plainError } from "../../plainError";
import { Big, Btn, Chips, Clear, Failed, Fields, Form, InSheet, List, PageTop, Pill, Round, Row, Say, Screen, Sec, Seg, Sure, Toggle, Waiting, usePh, type Field } from "../kit";
import { useLoad } from "../useLoad";
import { many } from "../orderWork";
import { at, full } from "../phoneRoute";
import { Saved } from "./saved";
import { since } from "./Pay";

const plain = (t: string) => t[0].toUpperCase() + t.slice(1).toLowerCase();
const nameOf = (id: string) => plain(TABS.find((t) => t.id === id)?.label || id.replace(/_/g, " "));
const useQueue = () => useLoad<QueuedEmail[]>("email-queue", readEmailQueue);
const useEmails = () => useLoad<LoadedEmails>("emails", readEmailSettings);
/** Keeps the whole set of emails, as the page on a computer does. */
function useKeepEmails() {
  const ph = usePh(), { data, put } = useEmails(), [busy, setBusy] = useState(false);
  const keep = async (next: NotificationSettings, said: string) => {
    setBusy(true);
    try { await adminApi.saveNotificationSettings(next); put({ ...data!, data: next, original: JSON.stringify(next) }); ph.toast(said); return true; }
    catch (e) { ph.toast(plainError(e, "That didn't save"), { bad: true }); return false; } finally { setBusy(false); }
  };
  return { keep, busy };
}
const Hold = ({ title, failed, again }: { title: string; failed: boolean; again: () => unknown }) => <Screen top={<PageTop title={title} />}>{failed ? <Failed what="Your emails" retry={() => { void again(); }} /> : <Waiting label="Loading your emails" />}</Screen>;

export function Emails() {
  const ph = usePh(), { data: L, failed, again } = useEmails(), { data: queue } = useQueue(), { keep, busy } = useKeepEmails(), [show, setShow] = useState("all"), [sending, setSending] = useState(false);
  // "Change the words" on a launch asks for one email by name.
  useEffect(() => { const id = wantedEmail(); if (id) { clearWantedEmail(); ph.go(at("email", id)); } }, []);
  if (!L) return <Hold title="Emails" failed={failed} again={again} />;
  const d = L.data, wrong = problemTemplates(Object.fromEntries(TEMPLATE_IDS.map((id) => [id, d[id]]))), alerts: Partial<Record<AlertKey, boolean>> = d.shopAlerts || {}, groups = [...new Set(TABS.map((t) => t.group))], gaveUp = (queue || []).filter((q) => q.status === "failed").length;
  const week = async () => { setSending(true); try { await emailFunction({ action: "weeklySummaryNow" }); ph.toast("It's on its way to you"); } catch (e) { ph.toast(plainError(e, "It wasn't sent"), { bad: true }); } finally { setSending(false); } };
  return (
    <Screen top={<PageTop title="Emails" />}>
      {!!queue?.length && <button type="button" className="card late wide" onClick={() => ph.go(at("sent"))}><h2>{gaveUp ? `${many(gaveUp, "email")} didn't go out` : `${many(queue.length, "email")} waiting to go`}</h2><p>{gaveUp ? "See why, and try again" : "The shop tries again by itself"}</p></button>}
      <Chips label="Which emails" value={show} onChange={setShow} items={[["all", "All"], ...groups.map((g) => [g, GROUP_LABELS[g] || g] as [string, string])]} />
      <List>{TABS.filter((t) => show === "all" || t.group === show).map((t) => { const id = t.id as TemplateKey; return <Row key={id} icon="mail" t={plain(t.label)} d={fillSample(id, sentTemplate(id, d).subject || "")} end={wrong[id] ? <Pill tone="a">Fix</Pill> : isSending(id, d) ? undefined : <Pill>Off</Pill>} onClick={() => ph.go(at("email", id))} />; })}</List>
      <Sec title="Emails to you" />
      <List>{ALERTS.map((a) => <Toggle key={a.key} t={{ newOrder: "A new order", shipped: "A copy of each one sent", dailyOrderDigest: "Orders that need you", weeklySummary: "Last week in numbers" }[a.key]} d={a.when} on={alerts[a.key] !== false} busy={busy} onChange={(on) => { void keep({ ...d, shopAlerts: { ...alerts, [a.key]: on } } as NotificationSettings, on ? "You'll get it" : "Turned off"); }} />)}
        <Row lo icon="send" t={sending ? "Sending" : "Send me last week now"} next={false} disabled={sending} onClick={() => { void week(); }} /></List>
      <Sec title="All of them" />
      <List><Row icon="palette" t="Who they come from, and the look" onClick={() => ph.go(at("sender"))} /><Row icon="history" t="What went out" d={queue && !queue.length ? "Nothing is waiting" : undefined} onClick={() => ph.go(at("sent"))} /></List>
    </Screen>
  );
}

/* ── One email ─────────────────────────────────────────────────────── */

export function Email({ arg }: { arg: string }) {
  const { data: L, failed, again } = useEmails(), id = arg as TemplateKey;
  if (!L) return <Hold title="Email" failed={failed} again={again} />;
  if (!TEMPLATE_IDS.includes(id)) return <Screen top={<PageTop title="Email" />}><Big title="Not here" sub="There is no such email." /></Screen>;
  return <One key={id} id={id} L={L} />;
}
type Typed = "subject" | "body" | "signoff";
function One({ id, L }: { id: TemplateKey; L: LoadedEmails }) {
  const ph = usePh(), { keep, busy } = useKeepEmails(), [mine, setMine] = useState<any>(() => ({ ...L.data[id] })), [days, setDays] = useState(() => String((L.data[id] as any)?.delayDays ?? 14)), data = { ...L.data, [id]: mine } as NotificationSettings;
  const now = sentTemplate(id, data), own = ownWordsOf(id, data), problems = templateProblems(id, now), on = isSending(id, data), dirty = JSON.stringify(mine) !== JSON.stringify({ ...L.data[id] }), last = useRef<{ field: Typed; start: number | null; end: number | null }>({ field: "body", start: null, end: null }), from = ph.admin.saved?.communications?.fromName || "Lyricalmyrical Books";
  useSettingsDirty("phone-email", dirty && !busy);
  const set = (k: string, v: unknown) => setMine((o: any) => ({ ...o, [k]: v }));
  const caret = (e: SyntheticEvent<HTMLDivElement>) => { const t = e.target as HTMLInputElement, field = t.closest<HTMLElement>("[data-typed]")?.dataset.typed as Typed | undefined; if (field && typeof t.selectionStart === "number") last.current = { field, start: t.selectionStart, end: t.selectionEnd }; };
  const add = (name: string) => { const field: Typed = name === "items_table" ? "body" : last.current.field, c = field === last.current.field ? last.current : { start: null, end: null }, next = insertAt(now[field] || "", `{{${name}}}`, c.start, c.end); set(field, next.value); last.current = { field, start: next.caret, end: next.caret }; ph.toast(`Put in the ${field === "body" ? "words" : field === "subject" ? "subject" : "ending"}`); };
  const test = () => ph.openSheet({ title: "Send a test", node: <Form button="Send it" note="These words, saved or not, with made-up details." start={{ to: ph.admin.user.email }} fields={[{ id: "to", label: "To", kind: "email", required: true }]} save={async (v) => { if (!v.to.includes("@")) return "That doesn't look like an email address."; try { await sendTestEmail(id, now, data.brand, v.to); } catch (e) { return plainError(e, "The test wasn't sent"); } ph.closeSheet(() => ph.toast(`Sent to ${v.to.trim()}`)); }} /> });
  const reset = () => ph.openSheet({ title: "Put the first words back?", node: <Sure yes="Put them back" no="Keep mine" text="Yours are replaced. Nothing is kept until you press Save." run={() => { setMine({ ...defaultTemplate(id, data), enabled: mine.enabled }); ph.closeSheet(); }} /> });
  const typed = (f: Field & { id: Typed }) => <div data-typed={f.id} onSelect={caret}><Fields v={{ [f.id]: now[f.id] || "" }} set={set} fields={[f]} /></div>;
  const keepIt = () => { const n = Number(days), next = { ...mine }; if (id === "review_request" && days.trim() && Number.isFinite(n)) { next.delayDays = Math.min(90, Math.max(1, Math.round(n))); setMine(next); setDays(String(next.delayDays)); } void keep({ ...L.data, [id]: next } as NotificationSettings, "Saved"); };
  return (
    <Screen top={<PageTop title={nameOf(id)} right={!isDefaultTemplate(id, data) && <Round n="undo" label="Put the first words back" onClick={reset} />} />} foot={<><Btn onClick={test}>Send a test</Btn><Btn k w busy={busy} disabled={!dirty || !ph.online} onClick={keepIt}>Save</Btn></>}>
      <div className="card mailp"><p className="sm between"><b>{from}</b><span>now</span></p><h2>{fillSample(id, now.subject || "")}</h2><iframe srcDoc={compilePreviewHtml(id, data, null)} sandbox="" title={`How “${nameOf(id)}” looks`} className="letter" /></div>
      {problems.map((p) => <Say key={p.text} tone={p.tone === "danger" ? "hot" : undefined} icon="alert">{p.text}</Say>)}
      <List><Toggle t="Send it by itself" on={on} onChange={(v) => set("enabled", v)} /></List>
      {id === "review_request" && <Fields v={{ days }} set={(_, v) => { const t = v.replace(/\D/g, ""), n = Number(t); setDays(t); if (t && n >= 1 && n <= 90) set("delayDays", n); }} fields={[{ id: "days", label: "Days after it's sent", kind: "number", hint: "From 1 to 90." }]} />}
      <Sec title="The words" />
      {data.brand?.emailStyle === "slip" && <Fields v={{ headline: mine.headline || "" }} set={set} fields={[{ id: "headline", label: "Headline", max: 80, placeholder: SLIP_HEADLINES[id] || "Headline" }]} />}
      {typed({ id: "subject", label: "Subject" })}
      {typed({ id: "body", label: "Words", kind: "long", rows: 9 })}
      <p className="b6 insline">Put in a detail</p>
      <div className="opts ins">{(PLACEHOLDERS[id as keyof typeof PLACEHOLDERS] || []).map((n) => <button type="button" key={n} onMouseDown={(e) => e.preventDefault()} onClick={() => add(n)}>{plainName(n)}</button>)}</div>
      <Fields v={{ buttonText: now.buttonText || "" }} set={set} fields={[{ id: "buttonText", label: "Button" }]} />
      {typed({ id: "signoff", label: "Ending", kind: "long", rows: 2, placeholder: own ? "None" : "Thanks," })}
      {own && Object.keys(SLIP_FIELDS).some((k) => own[k as SlipField] !== undefined) && <><Sec title="Around the order" /><Fields v={Object.fromEntries(Object.keys(SLIP_FIELDS).map((k) => [k, mine[k] || ""]))} set={set} fields={(Object.keys(SLIP_FIELDS) as SlipField[]).filter((k) => own[k] !== undefined).map((k) => ({ id: k, label: SLIP_FIELDS[k], max: 200, placeholder: own[k] }))} /></>}
    </Screen>
  );
}

/* ── Who they come from, and the look ──────────────────────────────── */

export function EmailSender() {
  const { data: L, failed, again } = useEmails();
  if (!L) return <Hold title="Who they come from" failed={failed} again={again} />;
  return <Saved title="Who they come from">{(s) => <SenderForm L={L} comms={s.communications || {}} />}</Saved>;
}
function SenderForm({ L, comms }: { L: LoadedEmails; comms: Record<string, any> }) {
  const ph = usePh(), { keep, busy } = useKeepEmails(), [who, setWho] = useState<Sender>(() => senderOf(comms)), [brand, setBrand] = useState(() => ({ ...L.data.brand })), [working, setWorking] = useState(""), [gmail, setGmail] = useState<{ ok: boolean; text: string } | null>(null), { data: log } = useLoad<EmailLogEntry[]>("email-log", () => readEmailLog(50));
  const wrong = senderProblems(who), whoDirty = JSON.stringify(who) !== JSON.stringify(senderOf(comms)), lookDirty = JSON.stringify(brand) !== JSON.stringify(L.data.brand), refused = lastGmailProblem(log || []), logo = String(brand.logoUrl || ""), color = String(brand.brandColor || ""), badColor = !!color && !/^#[0-9a-f]{3,8}$/i.test(color.trim());
  useSettingsDirty("phone-sender", (whoDirty || lookDirty) && !busy && !working);
  const save = async () => {
    setWorking("save");
    try { if (whoDirty && !(await ph.admin.saveSection("communications", { communications: withSender(comms, who) }))) return; if (lookDirty && !(await keep({ ...L.data, brand }, "Saved"))) return; if (!lookDirty) ph.toast("Saved"); } finally { setWorking(""); }
  };
  const check = async () => { setWorking("gmail"); try { const r = await emailFunction({ action: "verifyGmail" }); setGmail(r.ok ? { ok: true, text: "Gmail works. Your emails can go out." } : { ok: false, text: r.error || "Gmail refused the app password." }); } catch (e) { setGmail({ ok: false, text: plainError(e, "Gmail couldn't be checked") }); } finally { setWorking(""); } };
  return (
    <Screen top={<PageTop title="Who they come from" />} foot={<Btn k w busy={working === "save" || busy} disabled={(!whoDirty && !lookDirty) || !!Object.keys(wrong).length || !ph.online} onClick={() => { void save(); }}>Save</Btn>}>
      {refused && <Say tone="hot" icon="alert">Gmail refused the last email: {refused.error}</Say>}
      <Fields v={who} wrong={wrong} set={(k, v) => setWho((o) => ({ ...o, [k]: v }))} fields={[{ id: "fromName", label: "Name people see", placeholder: "Lyricalmyrical Books" }, { id: "replyTo", label: "Answers go to", kind: "email", hint: "Empty is the address that sends." }, { id: "fromEmail", label: "If Gmail is down, send from", kind: "email", hint: "Only for the backup sender, Resend." }]} />
      <Sec title="Gmail" />
      <List><Row icon="target" t={working === "gmail" ? "Asking Gmail" : "Check that it works"} d="Nothing is sent" next={false} disabled={!!working} onClick={() => { void check(); }} /><Row icon="key" t="Passwords and keys" d="On the whole settings page" onClick={() => ph.go(full("settings/notifications/setup"))} /></List>
      {gmail && <Say tone={gmail.ok ? "ok" : "hot"} icon={gmail.ok ? "check" : "alert"}>{gmail.text}</Say>}
      <Sec title="The look" />
      <Fields v={{ style: brand.emailStyle === "slip" ? "slip" : "classic", theme: brand.emailTheme === "dark" ? "dark" : "light", logo }} set={(k, v) => setBrand((o: any) => ({ ...o, [{ style: "emailStyle", theme: "emailTheme", logo: "logoUrl" }[k]!]: v }))} wrong={{ logo: logo && !safeLogoUrl(logo) ? "It has to start with https:// or emails leave it out." : undefined }} fields={[{ id: "style", label: "Style", kind: "pick", options: [["slip", "Order slip"], ["classic", "Classic"]] }, { id: "theme", label: "Background", kind: "pick", options: [["light", "Light"], ["dark", "Dark"]] }, { id: "logo", label: "Your logo's web address", kind: "url", placeholder: "https://" }]} />
      <div className="fld colour"><span>Colour</span><div><input type="color" aria-label="Choose the colour" value={/^#[0-9a-f]{6}$/i.test(color) ? color : "#e8402a"} onChange={(e) => setBrand((o) => ({ ...o, brandColor: e.target.value }))} /><input aria-label="The colour's code" value={color} placeholder="#e8402a" autoCapitalize="none" onChange={(e) => setBrand((o) => ({ ...o, brandColor: e.target.value }))} /></div>{badColor && <small className="bad b6" role="alert">Use a code like #e8402a.</small>}</div>
      <div className="card mailp"><iframe srcDoc={compilePreviewHtml("order_confirmation", { ...L.data, brand } as NotificationSettings, null)} sandbox="" title="How they look" className="letter" /></div>
    </Screen>
  );
}

/* ── What went out ─────────────────────────────────────────────────── */

export function EmailsSent() {
  const ph = usePh(), { data: queue, again: queueAgain } = useQueue(), [count, setCount] = useState(50), [show, setShow] = useState<"all" | "look">("all"), [busy, setBusy] = useState(""), { data: log, failed, again, put } = useLoad<EmailLogEntry[]>("email-log", () => readEmailLog(count));
  const look = currentRows(log || []).filter(needsAttention), list = show === "look" ? look : log || [];
  const fresh = () => Promise.all([queueAgain(), again()]);
  const retry = async (q: QueuedEmail) => { setBusy(q.id); try { const r = await emailFunction({ action: "retryEmail", id: q.id }); if (r.status === "sent") ph.toast(`Sent to ${q.to}`); else ph.toast(`Still not sent. ${r.error || "The sender refused it"}`, { bad: true }); } catch (e) { ph.toast(plainError(e, "It couldn't be tried"), { bad: true }); } finally { setBusy(""); void fresh(); } };
  const stop = (q: QueuedEmail) => ph.openSheet({ title: "Stop sending this?", node: <Sure danger yes="Stop it" no="Keep trying" text={<>“{q.subject}” to {q.to} will never be sent.</>} run={async () => { try { await emailFunction({ action: "cancelEmail", id: q.id }); ph.closeSheet(() => ph.toast("It won't be sent")); void fresh(); } catch (e) { ph.toast(plainError(e, "It wasn't stopped"), { bad: true }); } }} /> });
  const more = async () => { setBusy("more"); try { put(await readEmailLog(count + 50)); setCount(count + 50); } catch { ph.toast("The rest didn't load", { bad: true }); } finally { setBusy(""); } };
  const open = (e: EmailLogEntry) => ph.openSheet({ title: e.subject || "An email", node: <InSheet><p className="b6">{emailLogBadge(e).label}</p><p className="sm" style={{ margin: "6px 0 14px", overflowWrap: "anywhere" }}>{emailLogDetail(e)}</p><List><Row lo icon="mail" t={e.to || "Nobody"} d={e.at ? new Date(e.at).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" }) : undefined} /></List></InSheet> });
  return (
    <Screen top={<PageTop title="What went out" />}>
      {!!queue?.length && <><Sec title="Waiting to go" />{queue.map((q) => <div key={q.id} className="card waits"><h2>{q.subject || "An email"}</h2><p className="sm">To {q.to}. {q.status === "failed" ? `Gave up after ${many(q.attempts, "try").replace("trys", "tries")}` : `Tried ${q.attempts} of ${MAX_TRIES} times`}.</p>{q.lastError && <p className="sm warn">{q.lastError}</p>}<div className="acts"><Btn i s w disabled={!!busy} onClick={() => stop(q)}>Stop</Btn><Btn k s w busy={busy === q.id} disabled={!!busy} onClick={() => { void retry(q); }}>Try now</Btn></div></div>)}</>}
      {failed ? <Failed what="The list" retry={() => { void again(); }} /> : !log ? <Waiting /> : <>
        <Seg label="Which emails" value={show} onChange={setShow} items={[["all", "All"], ["look", "Needs a look", look.length]]} />
        {list.length ? <List>{list.map((e) => { const b = emailLogBadge(e); return <Row key={e.id} t={e.subject || "An email"} d={e.to} d2={b.tone === "success" ? undefined : <span className={b.tone === "danger" ? "bad" : "warn"}>{b.label}</span>} end={<small>{since(e.at)}</small>} onClick={() => open(e)} next={false} />; })}</List> : show === "look" ? <Clear title="Nothing needs you" sub="Every recent email was accepted." /> : <p className="quiet">No emails yet. They stay here for 90 days.</p>}
        {show === "all" && log.length >= count && <Btn full busy={busy === "more"} onClick={() => { void more(); }}>50 more</Btn>}
      </>}
    </Screen>
  );
}
