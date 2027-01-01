// One message: what they wrote, what you answered, and a box to answer in.
import { useEffect, useRef, useState } from "react";
import { deleteMessage, hasReplied, isUnread, replyToMessage, restoredStatus, toDate } from "../messageApi";
import { draftReply, openMessage, useAssistant } from "../assistant/assistantStore";
import { plainError } from "../plainError";
import { Big, Btn, Failed, InSheet, LinkBtn, List, PageTop, Round, Row, Screen, Sure, Waiting, usePh } from "./kit";
import { useOrders } from "./phoneData";
import { dropMessage, markMessage, patchMessage, readMessage, readMessages, useMessages } from "./peopleData";
import { OrderRow } from "./OrdersScreen";
import { at } from "./phoneRoute";

const draftKey = (id: string) => `lm:phone-reply:${id}`;

export function Message({ arg: id }: { arg: string }) {
  const ph = usePh();
  const { messages, ready, failed } = useMessages(), { orders } = useOrders();
  const { status, reply, message: asked } = useAssistant();
  const m = messages.find((x) => x.id === id);
  // An older message isn't on the first page, so it is read on its own before saying it was deleted.
  const [alone, setAlone] = useState<"" | "gone" | "failed">("");
  const look = () => { setAlone(""); readMessage(id).then((there) => { if (!there) setAlone("gone"); }, () => setAlone("failed")); };
  const missing = ready && !m;
  useEffect(() => { if (missing) look(); }, [missing, id]);
  // What you were writing stays on this phone until it is sent.
  const [text, setText] = useState(() => { try { return localStorage.getItem(draftKey(id)) || ""; } catch { return ""; } });
  const [busy, setBusy] = useState(false), [again, setAgain] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { try { if (text) localStorage.setItem(draftKey(id), text); else localStorage.removeItem(draftKey(id)); } catch { /* not kept */ } const t = box.current; if (t) { t.style.height = "auto"; t.style.height = `${Math.min(t.scrollHeight || 48, 220)}px`; } }, [text, id]);
  // Opening it marks it read, as on a computer.
  useEffect(() => { if (m && isUnread(m)) void markMessage(m.id, "read").then(ph.admin.refreshBadges, () => {}); }, [m?.id]);
  useEffect(() => { if (m) openMessage({ id: m.id, name: m.name || "this reader", use: setText }); return () => openMessage(null); }, [m?.id]);
  const drafting = m && asked?.id === m.id ? reply : { text: "", writing: false, problem: "" };
  // A finished draft goes straight into the box, once, and only if nothing was typed meanwhile.
  const used = useRef("");
  useEffect(() => { if (drafting.text && drafting.text !== used.current && !text) { used.current = drafting.text; setText(drafting.text); } }, [drafting.text]);
  if (!m) return <Screen top={<PageTop />}>{failed || alone === "failed" ? <Failed what="This message" retry={() => { if (failed) void readMessages(); else look(); }} /> : alone === "gone" ? <Big title="Not here" sub="This message was deleted." /> : <Waiting label="Loading the message" />}</Screen>;

  const when = toDate(m.createdAt), first = (m.name || "them").split(" ")[0], theirs = orders.filter((o) => String(o.customer?.email || "").toLowerCase() === m.email.toLowerCase());
  const send = async () => {
    const body = text.trim();
    if (!body) { box.current?.focus(); ph.toast("Write something first"); return; }
    setBusy(true);
    try { const sent = await replyToMessage(m.id, body); patchMessage(m.id, { status: "replied", replies: [...(m.replies || []), sent] }); setText(""); setAgain(false); ph.toast(`Sent to ${m.email}`); ph.admin.refreshBadges(); }
    catch (e) { ph.toast(`${plainError(e, "It may not have been sent")} Look at the answers above before you send it again.`, { bad: true }); void readMessages(); }
    finally { setBusy(false); }
  };
  const put = (next: () => Promise<unknown>, said: string, undo?: () => Promise<unknown>) => ph.closeSheet(() => { next().then(() => { ph.toast(said, undo ? { label: "Undo", run: () => { void undo(); } } : {}); ph.admin.refreshBadges(); }, (e) => ph.toast(plainError(e, "That wasn't saved"), { bad: true })); });
  const more = () => ph.openSheet({ title: m.name || m.email, node: <InSheet><List>
    <Row lo icon="mail" t="Answer from your email app" href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: ${m.subject || "your message"}`)}`} next={false} />
    {m.status === "archived" ? <Row lo icon="archive" t="Bring it back" next={false} onClick={() => put(() => markMessage(m.id, restoredStatus(m)), "It's back with your messages")} />
      : <Row lo icon="archive" t="Put it away" next={false} onClick={() => { const was = m.status || "read"; put(() => markMessage(m.id, "archived"), "Put away", () => markMessage(m.id, was)); }} />}
    {!isUnread(m) && m.status !== "archived" && <Row lo icon="bell" t="Mark it as new" next={false} onClick={() => put(() => markMessage(m.id, "new"), "Marked as new")} />}
    <Row lo icon="person" t="Everything about them" next={false} onClick={() => ph.go(at("reader", m.email.toLowerCase()))} />
    <Row lo bad icon="bin" t="Delete it" onClick={() => ph.setSheet({ title: "Delete this message?", node: <Sure danger yes="Delete it" text="It's gone for good. Put it away instead if you may need it." run={async () => { try { await deleteMessage(m.id); ph.closeSheet(() => { ph.back(); dropMessage(m.id); ph.toast("Deleted"); }); } catch (e) { ph.closeSheet(() => ph.toast(plainError(e, "It wasn't deleted"), { bad: true })); } }} /> })} />
  </List></InSheet> });
  const answering = !hasReplied(m) || again;
  return (
    <Screen top={<PageTop title={m.name || m.email} right={<Round n="dots" label="More for this message" onClick={more} />} />}
      foot={answering ? <div className="grow">
        {!text && status?.on && <div style={{ marginBottom: 10 }}><Btn s icon="pencil" busy={drafting.writing} onClick={() => { void draftReply(""); }}>{drafting.writing ? "Writing one" : "Write one for me"}</Btn></div>}
        {drafting.problem && <p className="bad sm" role="alert" style={{ marginBottom: 8 }}>{drafting.problem}</p>}
        <div className="comp"><textarea ref={box} rows={1} maxLength={5000} placeholder={`Answer ${first}`} aria-label={`Your answer to ${first}`} value={text} disabled={busy} onChange={(e) => setText(e.target.value)} /><Round n="up" label="Send" onClick={() => { void send(); }} disabled={busy} /></div>
      </div> : <><LinkBtn w href={`mailto:${m.email}`}>Email app</LinkBtn><Btn k w onClick={() => setAgain(true)}>Answer again</Btn></>}>
      <p className="sm when">{[when && when.toLocaleString("en-CA", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }), m.page ? `from ${m.page}` : ""].filter(Boolean).join(", ")}</p>
      <div className="msg pre">{m.subject && <b className="blk">{m.subject}</b>}{m.message}</div>
      <p className="sm" style={{ margin: "6px 6px 0" }}>{m.email}{m.phone ? `, ${m.phone}` : ""}</p>
      {(m.replies || []).map((r, i) => <div key={i}><div className="msg me pre">{r.body}</div><p className="sm" style={{ textAlign: "right", margin: "6px 6px 0" }}>Sent {new Date(r.at).toLocaleDateString("en-CA", { month: "short", day: "numeric" })}</p></div>)}
      {theirs.length > 0 && <><div className="sec"><h2>Their orders</h2></div><List>{theirs.slice(0, 5).map((o) => <OrderRow key={o.id} o={o} mine />)}</List></>}
    </Screen>
  );
}
