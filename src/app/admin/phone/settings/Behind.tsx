// Behind the shop: what it is joined to, the AI for writing, privacy requests, backups, errors readers met, and counting visitors.
import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../../../../lib/firebase";
import { adminApi } from "../../api";
import { ago, checkBadge, FIX_ROUTES, healthSummary, routeHash, type HealthRecord } from "../../connections";
import { checkNow } from "../../healthCheck";
import { CLAUDE_CAPS, checkClaude, claudeMeter, DEFAULT_CLAUDE_CAP, usd } from "../../aiWriter";
import { readAiSettings, readClaudeUsage, saveAiSettings, VOICE_MAX } from "../../aiSettings";
import { loadAssistant, saveLimit, useAssistant } from "../../assistant/assistantStore";
import { downloadPersonalData, erasedWords, eraseWords, type ReviewAction } from "../../privacyActions";
import { describeBackup, describeBackupDay, describeOutside, type BackupDay, type BackupRecord } from "../../backupStatus";
import { backupNow, fetchBackupText, listBackups } from "../../backupCalls";
import { formatBackupDayLabel } from "../../backupRestore";
import { download, exportList, type ExportKind } from "../../exportLists";
import { KIND_LABELS, shopErrorRows, type ShopErrorRow } from "../../shopErrors";
import { isOwnerDevice, OWNER_DEVICE_PARAM, setOwnerDevice } from "../../../lib/ownerDevice";
import { copyText } from "../../clipboard";
import { useSettingsDirty } from "../../settingsDirty";
import { plainError } from "../../plainError";
import { Big, Btn, Clear, Failed, Fields, Gap, InSheet, List, PageTop, Row, Say, Screen, Sec, Sure, Toggle, Waiting, cx, usePh, type Values } from "../kit";
import { useLoad } from "../useLoad";
import { many } from "../orderWork";
import { at, full } from "../phoneRoute";
import { since } from "./Pay";

/* ── What the shop is joined to ────────────────────────────────────── */

export function Links() {
  const ph = usePh(), { data, failed, again, put } = useLoad<{ r: HealthRecord }>("health", async () => ({ r: await adminApi.getHealthStatus() })), [busy, setBusy] = useState(false);
  const r = data?.r, rows = r?.checks || [], sum = data ? healthSummary(r || null) : null;
  const check = async () => { setBusy(true); try { const next = await checkNow(); put({ r: next }); const bad = (next?.checks || []).filter((c) => c.state === "problem").length; ph.toast(bad ? `${many(bad, "thing")} still need you` : "Everything works", { bad: !!bad }); } catch (e) { ph.toast(plainError(e, "The check didn't finish"), { bad: true }); } finally { setBusy(false); } };
  // Backups have their own phone screen; every other fix opens the page that holds its settings.
  const fix = (f?: string) => (f === "backups" ? at("set-backups") : f && FIX_ROUTES[f] ? routeHash(FIX_ROUTES[f]) : "");
  return (
    <Screen top={<PageTop title="Connections" />} foot={<Btn k w busy={busy} disabled={!ph.online} onClick={() => { void check(); }}>Check them now</Btn>}>
      {failed ? <Failed what="The last check" retry={() => { void again(); }} /> : !data || !sum ? <Waiting /> : <>
        <Big title={sum.label} sub={r?.checkedAt ? `Checked ${since(r.checkedAt)}` : "The shop checks itself every hour"} />
        {!!rows.length && <List>{[...rows].sort((a, b) => Number(b.state === "problem") - Number(a.state === "problem")).map((c) => { const bad = c.state === "problem", to = fix(c.fix); return <Row key={c.id} wrap={bad} t={c.label} d={c.state === "off" ? checkBadge(c).label : bad ? <span className="bad">{c.detail || "Stopped"} Last worked {ago(c.lastOkAt)}.</span> : `Worked ${since(c.lastOkAt) || "before"}`} end={<i className={cx("dot", c.state === "ok" && "ok", c.state === "off" && "off")} />} onClick={to ? () => ph.go(to) : undefined} />; })}</List>}
      </>}
    </Screen>
  );
}

/* ── AI for writing ────────────────────────────────────────────────── */

const Bar = ({ share }: { share: number }) => <div className="meters one"><div><i><u style={{ width: `${Math.min(100, Math.max(0, share * 100))}%` }} /></i></div></div>;
export function AiWriting() {
  const ph = usePh(), { status, loadProblem } = useAssistant(), { data, failed, again, put } = useLoad<{ s: Record<string, any>; use: any }>("ai-settings", async () => { const s = await readAiSettings(); return { s, use: s.claudeKey ? await readClaudeUsage() : {} }; });
  const [v, setV] = useState<Values>({}), [busy, setBusy] = useState("");
  useEffect(() => { void loadAssistant(); }, []);
  const m = status?.meter, s = data?.s, limit = v.limit ?? (m ? String(m.capDollars) : ""), voice = v.voice ?? String(s?.voice || "");
  const limitDirty = !!m && limit !== String(m.capDollars), voiceDirty = !!s && voice.trim() !== String(s.voice || "");
  useSettingsDirty("phone-ai", (limitDirty || voiceDirty) && !busy);
  const keep = async (fields: Record<string, unknown>, said: string) => { try { await saveAiSettings(fields); put({ use: data!.use, s: { ...s!, ...fields } }); ph.toast(said); return true; } catch (e) { ph.toast(plainError(e, "That didn't save"), { bad: true }); return false; } };
  const save = async () => {
    setBusy("save");
    try {
      if (limitDirty) { const n = Number(limit); if (!Number.isInteger(n) || n < 1 || n > 100) { ph.toast("Choose whole dollars, from 1 to 100", { bad: true }); return; } const wrong = await saveLimit(n); if (wrong) { ph.toast(wrong, { bad: true }); return; } ph.toast(`The AI stops at US$${n} a month`); }
      if (voiceDirty) { const next = voice.trim().slice(0, VOICE_MAX); if (!(await keep({ voice: next }, "Saved"))) return; }
      setV({});
    } finally { setBusy(""); }
  };
  const cap = CLAUDE_CAPS.includes(Number(s?.claudeCap)) && s?.claudeCap !== "" && s?.claudeCap != null ? Number(s.claudeCap) : DEFAULT_CLAUDE_CAP, claude = claudeMeter(data?.use, cap);
  const test = async () => { setBusy("claude"); const r = await checkClaude(); setBusy(""); ph.toast(r.message, { bad: !r.ok }); void again(); };
  return (
    <Screen top={<PageTop title="AI for writing" />} foot={limitDirty || voiceDirty ? <Btn k w busy={busy === "save"} onClick={() => { void save(); }}>Save</Btn> : undefined}>
      {m ? <div className="card"><p className="sm">This month{m.rest ? ", and paused until the next" : ""}</p><div className="sum">US{usd(m.spentMicros)}</div><p className="sm">of US${m.capDollars}</p><Bar share={m.spentMicros / (m.capDollars * 1e6)} /></div> : loadProblem ? <Failed what="This month's cost" retry={() => { void loadAssistant(); }} /> : <Waiting />}
      {status?.off && <><Gap /><Say tone="hot" icon="spark">The AI is switched off, so nothing is written. You can turn it on in the assistant's settings.</Say></>}
      <Gap />
      {failed ? <Failed what="Your AI settings" retry={() => { void again(); }} /> : s && <><Fields v={{ limit, voice }} set={(k, x) => setV((o) => ({ ...o, [k]: k === "limit" ? x.replace(/\D/g, "") : x }))} fields={[m && { id: "limit", label: "Stop each month at, US$", kind: "number", hint: "The assistant shares it. It goes on your Google bill." }, { id: "voice", label: "How it should sound", kind: "long", rows: 5, max: VOICE_MAX, placeholder: "Warm and plain. Canadian spelling.", hint: `Every draft follows it. ${voice.length} of ${VOICE_MAX} letters.` }]} />
        <Say icon="lock">Only what's public about your books goes out. Never readers, orders or costs.</Say>
        <Sec title="Claude, for the inventory app" />
        {s.claudeKey ? <><Fields v={{ model: s.claudeModel === "best" ? "best" : "quick", cap: String(cap) }} set={(k, x) => { void (k === "model" ? keep({ claudeModel: x }, "Saved") : keep({ claudeCap: Number(x) }, "Saved")); }} fields={[{ id: "model", label: "Which one", kind: "pick", options: [["quick", "Quick, costs the least"], ["best", "Best writing"]] }, { id: "cap", label: "Its own limit each month", kind: "pick", options: CLAUDE_CAPS.map((c) => [String(c), c ? `US$${c}` : "None, your credits stop it"] as [string, string]) }]} />
          <List><Row icon="cash" t={`US${usd(claude.spentMicros)} this month`} d={claude.rest ? <span className="warn">Paused</span> : cap ? `of US$${cap}` : undefined} /><Row icon="target" t={busy === "claude" ? "Asking Claude" : "Check its key"} next={false} disabled={!!busy} onClick={() => { void test(); }} /><Row icon="key" t="Change or remove its key" d="On the whole settings page" onClick={() => ph.go(full("settings/general/tools"))} /></List></>
          : <List><Row icon="key" t="Add a Claude key" d="Only the inventory app uses it. On the whole settings page" onClick={() => ph.go(full("settings/general/tools"))} /></List>}</>}
    </Screen>
  );
}

/* ── Privacy requests ──────────────────────────────────────────────── */

const REVIEWS: Array<[ReviewAction, string]> = [["anonymize", "Keep the words, take off the name"], ["unpublish", "Take them off the site"], ["remove-text", "Blank the words"]];
/** `arg`: someone to look up, from their own page. */
export function PrivacyAsks({ arg }: { arg: string }) {
  const ph = usePh(), { data, failed, again } = useLoad<any[]>("privacy", () => adminApi.listPrivacyRequests()), [v, setV] = useState<Values>({ email: arg, reviews: "anonymize" }), [busy, setBusy] = useState("");
  const open = (data || []).filter((r) => r.status === "open"), done = (data || []).filter((r) => r.status !== "open").slice(0, 10), email = v.email.trim(), reviews = v.reviews as ReviewAction;
  const after = () => { void again(); ph.admin.refreshBadges(); };
  const copy = async (who: string, id?: string) => { setBusy(`copy:${who}`); try { await downloadPersonalData(who, id); ph.toast("The file is in your downloads. Send it to them"); after(); } catch (e) { ph.toast(plainError(e, "The file couldn't be made"), { bad: true }); } finally { setBusy(""); } };
  const erase = (who: string, id?: string) => ph.openSheet({ title: `Delete ${who}'s data?`, node: <Sure danger yes="Delete it all" text={eraseWords(reviews)} run={async () => { try { const r = await adminApi.privacyAction("privacyErase", who, id, { reviewAction: reviews }); ph.closeSheet(() => ph.toast(erasedWords(r))); after(); } catch (e) { ph.toast(plainError(e, "It wasn't deleted"), { bad: true }); } }} /> });
  const close = (r: any) => ph.openSheet({ title: "Close it with nothing done?", node: <Sure yes="Close it" no="Keep it open" text={`${r.email} isn't told. Answer them first if you haven't.`} run={async () => { try { await adminApi.closePrivacyRequest(r.id); ph.closeSheet(() => ph.toast("Closed")); after(); } catch (e) { ph.toast(plainError(e, "It wasn't closed"), { bad: true }); } }} /> });
  return (
    <Screen top={<PageTop title="Privacy requests" />}>
      {failed ? <Failed what="The requests" retry={() => { void again(); }} /> : !data ? <Waiting /> : <>
        {open.length ? <Big title={`${open.length} waiting`} sub="Check it's really them first: ask them to answer from that address." /> : <Clear title="None waiting" sub="A new one also comes to your email." />}
        {open.map((r) => <div key={r.id} className="card"><h2 className="any">{r.email}</h2><p className="sm">{r.type === "delete" ? "Wants everything deleted" : "Wants a copy of their data"}, {since(r.createdAt)}</p>{r.message && <p className="pre" style={{ marginTop: 8 }}>“{r.message}”</p>}
          <div className="acts"><Btn i s w disabled={!!busy} onClick={() => close(r)}>Close</Btn><Btn i={r.type === "delete"} k={r.type !== "delete"} s w busy={busy === `copy:${r.email}`} disabled={!!busy} onClick={() => { void copy(r.email, r.id); }}>Give a copy</Btn>{r.type === "delete" && <Btn danger s w disabled={!!busy} onClick={() => erase(r.email, r.id)}>Delete</Btn>}</div></div>)}
        <Sec title="Someone wrote to you instead?" />
        <Fields v={v} set={(k, x) => setV((o) => ({ ...o, [k]: x }))} fields={[{ id: "email", label: "Their email", kind: "email" }, { id: "reviews", label: "If you delete, their reviews", kind: "pick", options: REVIEWS, hint: "For the requests above too. Their name always goes." }]} />
        {email.includes("@") && <List><Row lo icon="doc" t="Give them a copy" next={false} disabled={!!busy} onClick={() => { void copy(email); }} /><Row lo bad icon="bin" t="Delete their data" disabled={!!busy} onClick={() => erase(email)} /></List>}
        {!!done.length && <><Sec title="Before" /><List>{done.map((r) => <Row key={r.id} t={r.email} d={`${r.type === "delete" ? "Deletion" : "A copy"}, ${r.status}`} end={<small>{since(r.createdAt)}</small>} />)}</List></>}
      </>}
    </Screen>
  );
}

/* ── Backups ───────────────────────────────────────────────────────── */

const TAKE: Array<[ExportKind, string, string]> = [["books-csv", "Books", "A spreadsheet"], ["books-json", "Books, every detail", "For another program"], ["customers", "Readers", "Everyone who ordered"], ["orders", "Orders", "Every real one, paid or not"]];
export function Backups() {
  const ph = usePh(), last = useLoad<{ r: BackupRecord }>("backup", () => getDoc(doc(db, "systemStatus", "backup")).then((x) => ({ r: x.exists() ? (x.data() as BackupRecord) : null }))), days = useLoad<BackupDay[]>("backup-days", async () => (await listBackups()).backups || []), [all, setAll] = useState(false), [busy, setBusy] = useState("");
  const view = last.data ? describeBackup(last.data.r) : null, out = last.data ? describeOutside(last.data.r) : null, whole = () => ph.go(full("settings/general/tools"));
  const run = async (what: string, step: () => Promise<string>) => { setBusy(what); try { ph.toast(await step()); } catch (e) { ph.toast(plainError(e, "That didn't work"), { bad: true }); } finally { setBusy(""); } };
  const now = async () => { setBusy("now"); try { const r = await backupNow(); ph.toast(r.ok ? "Saved" : r.error || "The backup didn't finish", { bad: !r.ok }); } catch (e) { ph.toast(plainError(e, "The backup didn't finish"), { bad: true }); } finally { await Promise.all([last.again(), days.again()]); setBusy(""); } };
  const day = (d: BackupDay) => { const label = formatBackupDayLabel(d.day, d.createdAt); ph.openSheet({ title: label, node: <InSheet><p className="sm" style={{ margin: "0 4px 12px" }}>{describeBackupDay(d).label}. {d.documents !== null ? `${d.documents.toLocaleString("en-CA")} records.` : ""}</p><List>{d.downloadable && <Row lo icon="down" t="Save a copy" next={false} onClick={() => ph.closeSheet(() => { void run("day", async () => { download(`lyricalmyrical-backup-${d.day}.json`, await fetchBackupText(d.day), "application/json"); return "It's in your downloads"; }); })} />}<Row lo icon="undo" t="Put the shop back to this day" d="On the whole settings page" onClick={whole} /></List></InSheet> }); };
  return (
    <Screen top={<PageTop title="Backups" />} foot={<Btn k w busy={busy === "now" || !!view?.running} disabled={!!busy || !ph.online} onClick={() => { void now(); }}>Back up now</Btn>}>
      {last.failed ? <Failed what="The last backup" retry={() => { void last.again(); }} /> : !view || !out ? <Waiting /> : <>
        <Big title={view.running ? "Backing up" : view.tone === "success" ? `Saved ${since(last.data?.r?.lastSuccessAt)}` : view.label} sub={view.tone === "success" ? "Every night at 3:17" : view.detail} />
        {view.exportNeedsRole && <Say icon="key">Google needs a yes from you for the second, faster copy. Your data is safe without it.</Say>}
        <List><Row wrap icon="archive" t={out.label} d={out.tone === "success" ? "In another Google project too, photos included" : out.detail} end={<i className={cx("dot", out.tone === "success" && "ok", out.tone === "neutral" && "off")} />} onClick={out.needsAccess ? whole : undefined} />{view.exportNeedsRole && <Row icon="key" t="Give Google that yes" d="The steps are on the whole settings page" onClick={whole} />}</List>
      </>}
      <Sec title="Each day" />
      {days.failed ? <Failed what="The days" retry={() => { void days.again(); }} /> : !days.data ? <Waiting /> : days.data.length ? <><List>{(all ? days.data : days.data.slice(0, 4)).map((d) => { const b = describeBackupDay(d); return <Row key={d.day} icon="archive" t={formatBackupDayLabel(d.day, d.createdAt)} d={b.tone === "success" ? (d.documents !== null ? `${d.documents.toLocaleString("en-CA")} records` : b.label) : <span className="warn">{b.label}</span>} onClick={() => day(d)} />; })}</List>{days.data.length > 4 && !all && <Btn full onClick={() => setAll(true)}>All {days.data.length} days</Btn>}</> : <p className="quiet">None yet. The first is made tonight.</p>}
      <Sec title="Take a list with you" />
      <List>{TAKE.map(([k, t, d]) => <Row key={k} icon="doc" t={t} d={busy === k ? "Getting it ready" : d} next={false} disabled={!!busy} onClick={() => { void run(k, async () => { const f = await exportList(k); if (!f) return "There is nothing to put in it yet"; download(...f); return "It's in your downloads"; }); }} />)}</List>
      <Sec title="From a file" />
      <List><Row icon="up" t="Bring the shop back from a file" d="On the whole settings page" onClick={whole} /></List>
    </Screen>
  );
}

/* ── Errors readers met ────────────────────────────────────────────── */

export function ShopErrors() {
  const ph = usePh(), { data, failed, again, put } = useLoad<ShopErrorRow[]>("shop-errors", async () => shopErrorRows(await adminApi.getClientErrors(50))), rows = data || [];
  const clear = async (ids: string[]) => { try { await adminApi.clearClientErrors(ids); put(rows.filter((r) => !ids.includes(r.id))); ph.toast(ids.length === 1 ? "Cleared" : "All cleared"); } catch (e) { ph.toast(plainError(e, "That didn't clear"), { bad: true }); } };
  return (
    <Screen top={<PageTop title="Errors readers met" />} foot={rows.length > 1 ? <Btn w onClick={() => ph.openSheet({ title: "Clear them all?", node: <Sure yes="Clear them" no="Not now" text="Any that happens again comes back to this list." run={async () => { await clear(rows.map((r) => r.id)); ph.closeSheet(); }} /> })}>Clear all</Btn> : undefined}>
      {failed ? <Failed what="The errors" retry={() => { void again(); }} /> : !data ? <Waiting /> : !rows.length ? <Clear title="None" sub="Every page has worked for your readers." /> : <>
        <Big title={`${rows.length} to look at`} sub="They leave by themselves after 30 days." />
        {rows.map((r) => <div key={r.id} className="card"><h2>{r.section || KIND_LABELS[r.kind] || "Script"}</h2><p className="sm">{r.count === 1 ? "Once" : `${r.count} times`}, on {r.lastPath}{r.paths.length > 1 ? ` and ${r.paths.length - 1} more` : ""}, {since(r.lastSeen ? new Date(r.lastSeen).toISOString() : "")}</p><p className="codeline">{r.message}</p>
          <div className="acts"><Btn i s w onClick={() => { void copyText([r.message, r.lastPath, r.stack].filter(Boolean).join("\n"), "Error"); }}>Copy it</Btn><Btn k s w onClick={() => { void clear([r.id]); }}>Clear</Btn></div></div>)}
      </>}
    </Screen>
  );
}

/* ── Counting visitors ─────────────────────────────────────────────── */

export function Counting() {
  const ph = usePh(), [out, setOut] = useState(() => isOwnerDevice()), link = `${window.location.origin}${import.meta.env.BASE_URL || "/"}?${OWNER_DEVICE_PARAM}=on`, whole = () => ph.go(full("settings/general/visitors"));
  return (
    <Screen top={<PageTop title="Counting visitors" />}>
      <Sec title="Your own visits" />
      <List><Toggle t="Leave this phone out" d="So you don't count yourself" on={out} onChange={(on) => { setOwnerDevice(on); const now = isOwnerDevice(); setOut(now); ph.toast(now ? "This phone isn't counted" : "This phone is counted again"); }} /><Row lo wrap icon="link" t="Leave another one out" d="Open this link there once. Keep it to yourself: whoever opens it stops counting" end={<span className="b6">Copy</span>} next={false} onClick={() => { void copyText(link, "Link"); }} /></List>
      <Sec title="On the whole settings page" />
      <List><Row icon="chart" t="Google Analytics" d="Where they come from" onClick={whole} /><Row icon="eye" t="Microsoft Clarity" d="What they tap, as a recording" onClick={whole} /><Row icon="search" t="Google Search Console" d="What they searched for" onClick={whole} /><Row icon="link" t="Old addresses" d="Send an old page to a new one" onClick={whole} /></List>
    </Screen>
  );
}
