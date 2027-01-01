// People: who wrote, what readers said about a book, and everyone who has bought one.
import { useEffect, useMemo, useState } from "react";
import { hasReplied, isUnread, toDate } from "../messageApi";
import { buildCustomers, SEGMENT_LABELS, SEGMENT_TILES } from "../customerInsights";
import { getOrdersCached, ordersComplete, peekOrders } from "../ordersCache";
import { purchaseIndex, isVerifiedPurchase } from "../reviewInsights";
import { stampsFor } from "../reviewQueue";
import { reviewsApi, type Review } from "../../lib/reviews";
import { plainError } from "../plainError";
import { Big, Btn, Chips, Clear, Failed, FindBox, Form, List, Pic, Pill, Row, Screen, Seg, TabTop, Waiting, Who, usePh } from "./kit";
import { Ic } from "./icons";
import { useBooks } from "./phoneData";
import { coverOf } from "./BooksScreen";
import { patchReview, readMessages, readOlder, readReviews, useMessages, useReviews } from "./peopleData";
import { cad0, dayWords, many } from "./orderWork";
import { at, full } from "./phoneRoute";

type Part = "messages" | "reviews" | "buyers";
const HASH: Record<Part, string> = { messages: "#messages", reviews: "#reviews", buyers: "#customers" };

export function People({ arg }: { arg: string }) {
  const ph = usePh();
  const part: Part = arg === "reviews" || arg === "buyers" ? arg : "messages";
  const { messages } = useMessages(), { reviews } = useReviews();
  const open = messages.filter((m) => m.status !== "archived" && !hasReplied(m)).length, toRead = reviews.filter((r) => r.status === "pending").length;
  const sub = part === "messages" ? (open ? `${many(open, "person", "people")} waiting for an answer` : "Everyone has an answer") : part === "reviews" ? "They show on the site once you say yes" : "Everyone who bought a book";
  return (
    <Screen top={<TabTop title="People" />}>
      <Big title="People" sub={sub} />
      <Seg<Part> label="Which people" value={part} onChange={(p) => ph.go(HASH[p], true)} items={[["messages", "Messages", open], ["reviews", "Reviews", toRead], ["buyers", "Buyers"]]} />
      {part === "messages" ? <Messages /> : part === "reviews" ? <Reviews /> : <Buyers />}
    </Screen>
  );
}

function Messages() {
  const ph = usePh();
  const { messages, ready, failed, hasOlder } = useMessages();
  const [loading, setLoading] = useState(false);
  const older = () => { setLoading(true); readOlder().catch(() => ph.toast("Older messages didn't load. Try again.", { bad: true })).finally(() => setLoading(false)); };
  const [away, setAway] = useState(false);
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  const list = messages.filter((m) => (away ? m.status === "archived" : m.status !== "archived") && (!words || [m.name, m.email, m.subject, m.message].some((s) => (s || "").toLowerCase().includes(words))));
  if (failed) return <Failed what="Your messages" retry={() => { void readMessages(); }} />;
  if (!ready) return <Waiting label="Loading your messages" />;
  return <>
    {messages.length > 8 && <FindBox label="Name, email or words" value={q} onChange={setQ} />}
    {list.length ? <List label="Messages">{list.map((m) => { const d = toDate(m.createdAt); return <Row key={m.id} pic={<Who name={m.name || m.email} />} t={m.name || m.email} d={m.subject || m.message} next={false}
      end={hasReplied(m) ? <span className="sm">Answered</span> : isUnread(m) ? <span className="dot" role="img" aria-label="New" /> : <span className="sm">{d ? dayWords(d.toISOString()) : ""}</span>} onClick={() => ph.go(at("message", m.id))} />; })}</List>
      : <Clear title={words ? "No message matches" : away ? "Nothing put away" : "No messages"} sub={words || away ? undefined : "Messages from the form on your site come here."} />}
    {hasOlder && <Btn i full busy={loading} onClick={older}>Show older messages</Btn>}
    <div className="gap" />
    <List><Row icon="archive" t={away ? "Back to your messages" : "Put away"} onClick={() => setAway(!away)} /><Row icon="mail" t="Emails your shop sent" d="What went out, and what didn't" onClick={() => ph.go("#settings/notifications/deliveries")} /></List>
  </>;
}

const Stars = ({ n }: { n: number }) => <span className="stars" role="img" aria-label={`${n} of 5`}>{[1, 2, 3, 4, 5].map((i) => <Ic key={i} n="star" c={i <= n ? "f" : ""} />)}</span>;
function Reviews() {
  const ph = usePh();
  const { reviews, ready, failed } = useReviews();
  const { books } = useBooks();
  const [show, setShow] = useState<"pending" | "approved" | "rejected">("pending");
  const [orders, setOrders] = useState<any[] | null>(ordersComplete() ? peekOrders() : null);
  useEffect(() => { if (!orders) getOrdersCached({ scope: "all" }).then(setOrders).catch(() => {}); }, []);
  const bought = useMemo(() => (orders ? purchaseIndex(orders) : null), [orders]);
  const decide = async (r: Review, status: Review["status"], quiet = false) => {
    const was = r.status; patchReview(r.id, { status });
    try {
      const stamp = status === "approved" ? (await stampsFor([r], bought)).get(r.id) || {} : {};
      await reviewsApi.setStatus(r.id, status, stamp);
      ph.admin.refreshBadges();
      if (!quiet) ph.toast(status === "approved" ? "It's on the book's page" : "Hidden. Nobody sees it", { label: "Undo", run: () => { void decide({ ...r, status }, was, true); } });
    } catch (e) { patchReview(r.id, { status: was }); ph.toast(plainError(e, "That wasn't saved"), { bad: true }); }
  };
  const answer = (r: Review) => ph.openSheet({ title: `Answer ${r.authorName}`, node: <Form button={r.reply?.body ? "Save the answer" : "Answer"} note="It shows under the review, on the book's page." fields={[{ id: "words", label: "Your answer", kind: "long", max: 2000 }]} start={{ words: r.reply?.body || "" }}
    save={async (v) => { await reviewsApi.setReply(r.id, v.words); patchReview(r.id, { reply: v.words.trim() ? { ...(r.reply as any), body: v.words.trim() } : undefined } as any); ph.closeSheet(() => ph.toast(v.words.trim() ? "Your answer is saved" : "Answer taken off")); }} /> });
  const pin = async (r: Review) => { try { await reviewsApi.setFeatured(r.id, !r.featured); patchReview(r.id, { featured: !r.featured }); ph.toast(r.featured ? "No longer on top" : "On top of the book's page"); } catch (e) { ph.toast(plainError(e, "That wasn't saved"), { bad: true }); } };
  if (failed) return <Failed what="Your reviews" retry={() => { void readReviews(); }} />;
  if (!ready) return <Waiting label="Loading your reviews" />;
  const list = reviews.filter((r) => r.status === show);
  return <>
    <Chips label="Which reviews" value={show} onChange={setShow} items={[["pending", "To read", list.length && show === "pending" ? list.length : 0], ["approved", "On the site"], ["rejected", "Hidden"]]} />
    {list.length ? list.slice(0, 60).map((r) => { const b = books.find((x) => x.id === r.bookId), real = r.verified === true || (!!bought && isVerifiedPurchase(r, bought)); return (
      <div className="card" key={r.id}>
        <div className="rvh"><Pic c="th" src={coverOf(b, 160)} name={b?.title || ""} /><div className="grow"><p className="b6">{b?.title || "A book"}</p><p className="sm">{r.authorName}{real ? ", bought it" : ""}</p></div><Stars n={r.rating} /></div>
        {r.title && <p className="b6" style={{ marginTop: 12 }}>{r.title}</p>}
        <p style={{ margin: "10px 2px 14px" }}>{r.body}</p>
        {r.reply?.body && <p className="sm" style={{ margin: "-4px 2px 14px" }}>You answered: {r.reply.body}</p>}
        <div className="acts" style={{ margin: 0 }}>
          {show !== "rejected" && <Btn i s w onClick={() => { void decide(r, "rejected"); }}>Hide</Btn>}
          {show !== "approved" ? <Btn k s w onClick={() => { void decide(r, "approved"); }}>Show it</Btn> : <Btn i s w onClick={() => { void pin(r); }}>{r.featured ? "Take off top" : "Keep on top"}</Btn>}
          <Btn i s onClick={() => answer(r)}>Answer</Btn>
        </div>
      </div>); }) : <Clear title={show === "pending" ? "All read" : "None here"} sub={show === "pending" ? "New ones wait here until you say yes." : undefined} />}
    <div className="gap" />
    <List><Row icon="star" t="Every review" d="Search, and many at once" onClick={() => ph.go(full("reviews"))} /></List>
  </>;
}

function Buyers() {
  const ph = usePh();
  const [orders, setOrders] = useState<any[] | null>(ordersComplete() ? peekOrders() : null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState(""), [group, setGroup] = useState("all"), [more, setMore] = useState(40);
  const read = () => { setFailed(false); getOrdersCached({ scope: "all" }).then(setOrders).catch(() => setFailed(true)); };
  useEffect(() => { if (!orders) read(); }, []);
  const all = useMemo(() => buildCustomers(orders || []).sort((a, b) => b.lastOrderAt - a.lastOrderAt), [orders]);
  const words = q.trim().toLowerCase(), tile = SEGMENT_TILES.find((t) => t.id === group);
  const list = all.filter((c) => (!tile || tile.segments.includes(c.segment)) && (!words || `${c.name} ${c.email} ${c.city}`.toLowerCase().includes(words)));
  if (failed) return <Failed what="Your buyers" retry={read} />;
  if (!orders) return <Waiting label="Loading your buyers" />;
  return <>
    <FindBox label="Name, email or city" value={q} onChange={(v) => { setQ(v); setMore(40); }} />
    <Chips label="Which buyers" value={group} onChange={(g) => { setGroup(g); setMore(40); }} items={[["all", "Everyone", all.length], ...SEGMENT_TILES.map((t) => [t.id, t.label, all.filter((c) => t.segments.includes(c.segment)).length] as [string, string, number])]} />
    {list.length ? <List label="Buyers">{list.slice(0, more).map((c) => <Row key={c.key} pic={<Who name={c.name || c.email} />} t={c.name || c.email} d={`${many(c.orderCount, "order")}, ${c.daysSinceLast === 0 ? "today" : c.daysSinceLast === 1 ? "yesterday" : dayWords(new Date(c.lastOrderAt).toISOString())}`} end={cad0(c.totalSpent)} onClick={() => ph.go(at("reader", c.key))} next={false} label={`${c.name || c.email}, ${SEGMENT_LABELS[c.segment]}`} />)}</List> : <Clear title="Nobody matches" />}
    {list.length > more && <><div className="gap" /><Btn full onClick={() => setMore(more + 40)}>Show more</Btn></>}
    <div className="gap" />
    <List>
      <Row icon="shop" t="Bookshops that order" d="Their accounts, and what they owe" end={ph.admin.badges.askingShops ? <Pill tone="a">{ph.admin.badges.askingShops} asking</Pill> : undefined} onClick={() => ph.go("#bookshops")} />
      <Row icon="clock" t="Waiting for a book" d="Told when it's back" onClick={() => ph.go(at("waitlist"))} />
      <Row icon="people" t="The whole list" d="Tags, and a file of their emails" onClick={() => ph.go(full("customers"))} />
    </List>
  </>;
}
