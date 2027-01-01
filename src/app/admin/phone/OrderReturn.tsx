// Someone sends their books back: say where to send them, write down what came back, then refund. The steps, what may be
// refunded and the calls are returnCase.ts, the same as on the order page.
import { useState } from "react";
import { formatMinor, refundableMinor, RETURN_STEPS, returnStepLabel, returnStepsDone } from "../orderLines";
import { inspectionState, returnAmount, returnLines, returnRefund, takeReturnStep, type Inspection, type ReturnStep } from "../returnCase";
import { plainError } from "../plainError";
import { useSettingsDirty } from "../settingsDirty";
import { Big, Gap, Btn, Card, Chips, Failed, Fields, List, PageTop, Pic, Row, Say, Screen, Sec, Sure, Waiting, usePh } from "./kit";
import { useOrder } from "./OrderScreen";
import { useCover } from "./OrdersScreen";
import { reloadOrder } from "./phoneData";
import { Stepper } from "./Stepper";
import { firstName, many } from "./orderWork";

const END: Record<string, string> = { completed: "Refunded, and the books that can be sold are back in stock.", refund_pending: "The refund is on its way. Don't refund it again.", closed: "Closed without a refund. Nothing went back in stock.", rejected: "You said no, and they can read why on their order page." };
export function OrderReturn({ arg: id }: { arg: string }) {
  const { o, state, again } = useOrder(id);
  if (!o) return <Screen top={<PageTop title="Return" />}>{state === "loading" ? <Waiting /> : state === "failed" ? <Failed what="This return" retry={again} /> : <Big title="Not here" />}</Screen>;
  if (o.customerRequest?.type !== "return") return <Screen top={<PageTop title="Return" />}><Big title="No return" sub="Nobody asked to send this order back." /></Screen>;
  return <Return key={`${o.id}:${o.returnProgress?.state || "requested"}`} o={o} />;
}
function Return({ o }: { o: any }) {
  const ph = usePh(), cover = useCover(), saved = o.operations?.returnCase, state = o.returnProgress?.state || "requested", lines = returnLines(o), { inspected, everythingBack, suggested, currency } = returnRefund(o);
  const [words, setWords] = useState(saved?.instructions || ""), [seen, setSeen] = useState<Inspection>({}), [amount, setAmount] = useState((suggested / 100).toFixed(2)), [busy, setBusy] = useState(false);
  const money = returnAmount(o, amount), { complete, missing } = inspectionState(lines, seen), done = returnStepsDone(state), name = firstName(o), todo = returnStepLabel(state).replace(/^Step \d of \d — /, "").replace(" — ", ": ");
  useSettingsDirty("phone-return", !busy && ((state === "requested" && words.trim() !== String(saved?.instructions || "").trim()) || Object.keys(seen).length > 0));
  const take = async (step: ReturnStep, said: string) => {
    setBusy(true);
    try { await takeReturnStep(o, step, { instructions: words, inspection: seen, amountMinor: money.minor }); setSeen({}); ph.toast(said); }
    catch (e) { ph.toast(plainError(e, "Couldn't save that"), { bad: true }); }
    finally { await reloadOrder(o.id).catch(() => null); setBusy(false); }
  };
  const ask = (title: string, text: string, yes: string, step: ReturnStep, said: string, danger = false) => ph.openSheet({ title, node: <Sure text={text} yes={yes} no="Not yet" danger={danger} run={async () => { await take(step, said); ph.closeSheet(); }} /> });
  const set = (i: number, patch: Partial<Inspection[number]>) => setSeen((s) => ({ ...s, [i]: { ...(s[i] || { quantity: "", condition: "" }), ...patch } }));
  const noRefund = () => ask("Close it without a refund?", "For a parcel that never came, or if you decided not to refund. They're told it is closed. No money moves and nothing goes back in stock.", "Close it", "closed", "Closed");
  const sum = formatMinor(money.minor || 0, currency);
  const foot = state === "requested" ? <><Btn disabled={busy || !words.trim()} onClick={() => ask("Say no to this return?", "They read your words on their order page, and the request is closed. This can't be undone.", "Say no", "rejected", "They can read why", true)}>Say no</Btn><Btn k w busy={busy} disabled={!words.trim() || !lines.length} onClick={() => { void take("approved", "They can read where to send it"); }}>Yes, send it back</Btn></>
    : state === "approved" ? <><Btn disabled={busy} onClick={noRefund}>No refund</Btn><Btn k w busy={busy} onClick={() => { void take("received", "Now look at what came back"); }}>The parcel came</Btn></>
    : state === "received" ? <><Btn disabled={busy} onClick={noRefund}>No refund</Btn><Btn k w busy={busy} disabled={!complete} onClick={() => { void take("inspected", "Written down"); }}>That's what came</Btn></>
    : state === "inspected" ? <><Btn disabled={busy} onClick={noRefund}>No refund</Btn><Btn k w busy={busy} disabled={!everythingBack && !!money.error} onClick={() => ask(everythingBack ? "Refund the whole order?" : `Refund ${sum}?`, `${everythingBack ? "Everything they paid goes back, and the copies that can be sold are stock again." : "The order stays paid, and the copies that can be sold are stock again."} This can't be undone. For cash or e-Transfer, send the money back first: this only writes it down.`, "Refund it", "refund", "Refunded", true)}>{everythingBack ? "Refund everything" : `Refund ${money.error ? "them" : sum}`}</Btn></>
    : null;
  return (
    <Screen top={<PageTop title="Return" />} foot={foot}>
      {done >= 0 && <div className="segs up" aria-hidden="true">{RETURN_STEPS.map((s, i) => <i key={s} className={i <= done ? "y" : undefined} />)}</div>}
      <Big title={done >= 0 && done < 4 ? RETURN_STEPS[done] : done === 4 ? "Done" : "Closed"} sub={`${name}'s books. ${END[state] || `${todo.charAt(0).toUpperCase()}${todo.slice(1)}.`}`} />
      {o.customerRequest?.message && <Card><p className="sm" style={{ marginBottom: 4 }}>{name} wrote</p><p>{o.customerRequest.message}</p></Card>}{o.customerRequest?.message && <Gap />}
      {state === "requested" ? <>
        {!lines.length && <Say tone="hot" icon="alert">There are no printed books to send back. Refund it from the order if you agree, then close the request.</Say>}
        <Fields v={{ words }} set={(_, v) => setWords(v)} fields={[{ id: "words", label: "What they should know", kind: "long", rows: 6, max: 3000, hint: "Where to send it, by when and who pays the postage, or why not. They read this on their order page." }]} />
        <List><Row lo icon="x" t="Close it without a return" next={false} onClick={() => ask("Close this request?", "It leaves your list and can't be opened again. No money moves. Refund it from the order first if you agreed to one.", "Close it", "close", "Closed")} /></List>
      </> : saved?.instructions && <Card><p className="sm" style={{ marginBottom: 4 }}>You told them</p><p className="pre">{saved.instructions}</p></Card>}
      {state === "received" && <><Sec title="What came back" />{lines.map((i) => { const r = seen[i.index], n = r?.quantity ? Number(r.quantity) : 0; return (
        <div className="card back1" key={i.index} role="group" aria-label={i.title}><div className="row"><Pic c="th" src={cover(i)} name={i.title} /><span className="m"><span className="t blk wraps">{i.title}</span><span className="d blk wraps">{many(Number(i.quantity), "copy", "copies")} ordered{r?.quantity ? "" : ", not counted yet"}</span></span><Stepper label={`Copies of ${i.title} that came back`} value={n} max={Number(i.quantity)} onChange={(v) => set(i.index, { quantity: String(v) })} /></div>
          {n > 0 ? <Chips label="How they look" value={r?.condition || ""} onChange={(c) => set(i.index, { condition: c })} items={[["resellable", "Can be sold"], ["damaged", "Damaged"], ...(n > 1 ? [["mixed", "Some of each"] as [string, string]] : [])]} /> : !r?.quantity && <Chips label="None came back" value="" onChange={() => set(i.index, { quantity: "0" })} items={[["0", "None came back"]]} />}
          {n > 1 && r?.condition === "mixed" && <div className="row"><span className="m t">Can be sold</span><Stepper label="How many can be sold" value={Number(r.restockQuantity || 0)} max={n} onChange={(v) => set(i.index, { restockQuantity: String(v) })} /></div>}</div>); })}
        {complete && missing > 0 && <p className="quiet">{many(missing, "copy", "copies")} didn't come back, so you refund only the others.</p>}</>}
      {inspected.length > 0 && <><Sec title="What came back" /><List>{inspected.map((r: any) => <Row key={r.index} pic={<Pic c="th" src={cover(o.items[r.index])} name={o.items[r.index]?.title} />} t={o.items[r.index]?.title} d={`${r.quantity} of ${r.ordered ?? o.items[r.index]?.quantity} back`} end={<span>{r.restockQuantity ?? (r.condition === "resellable" ? r.quantity : 0)}<small>to stock</small></span>} />)}</List></>}
      {state === "inspected" && !everythingBack && <Fields v={{ amount }} set={(_, v) => setAmount(v)} wrong={{ amount: money.error }} fields={[{ id: "amount", label: `Refund (${currency})`, kind: "money", hint: `The books that came back cost ${formatMinor(suggested, currency)}. At most ${formatMinor(refundableMinor(o), currency)}.` }]} />}
      {["approved", "received"].includes(state) && <p className="quiet">When every book comes back, the whole order is refunded, postage and tax too. Otherwise you choose the amount.</p>}
    </Screen>
  );
}
