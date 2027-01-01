// What was changed and when: the admin's own log (auditLog.ts), by day, newest first.
import { useMemo, useState } from "react";
import { adminApi } from "../api";
import { Chips, Clear, Failed, FindBox, List, PageTop, Row, Screen, Sec, Waiting } from "./kit";
import { dayGroup } from "../assistant/assistantView";
import { useLoad } from "./useLoad";

const KINDS: Array<[string, string]> = [["", "Everything"], ["catalog", "Books"], ["orders", "Orders"], ["inventory", "Copies"], ["shipping", "Postage"], ["campaigns", "Discounts"], ["settings", "Settings"]];
const MOST = 300;

export function Activity() {
  const { data, failed, again } = useLoad<any[]>("activity", () => adminApi.getAuditLog(MOST)), [kind, setKind] = useState(""), [q, setQ] = useState("");
  const days = useMemo(() => {
    const words = q.trim().toLowerCase(), out = new Map<string, any[]>();
    for (const l of data || []) { if ((kind && l.type !== kind) || (words && !`${l.message} ${l.actor || ""}`.toLowerCase().includes(words))) continue; const day = Date.parse(l.createdAt) ? dayGroup(l.createdAt) : "No date"; out.set(day, [...(out.get(day) || []), l]); }
    return [...out];
  }, [data, kind, q]);
  const has = new Set((data || []).map((l) => l.type));
  return (
    <Screen top={<PageTop title="What was changed" />}>
      {!data ? (failed ? <Failed what="The list" retry={() => { void again(); }} /> : <Waiting label="Reading what was changed" />) : !data.length ? <Clear title="Nothing yet" sub="Changes to books, postage, discounts and settings are kept here as you make them." /> : <>
        <FindBox label="A book, a setting, a word" value={q} onChange={setQ} />
        <Chips label="What kind" value={kind} items={KINDS.filter(([k]) => !k || has.has(k))} onChange={setKind} />
        {days.map(([day, list]) => <div key={day}><Sec title={day} /><List>{list.map((l) => <Row key={l.id} lo wrap t={l.message} d={[Date.parse(l.createdAt) ? new Date(l.createdAt).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" }) : "", l.actor || ""].filter(Boolean).join(", ")} />)}</List></div>)}
        {!days.length && <p className="quiet">Nothing has that in it.</p>}
        <p className="quiet">{data.length >= MOST ? `The latest ${MOST} changes.` : "That's all of them."}</p></>}
    </Screen>
  );
}
