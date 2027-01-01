import "./look/orders.css";
import { useState } from "react";
import toast from "react-hot-toast";
import { packingInfo } from "./fulfillment";
import { RETURN_STEPS, formatMinor, refundableMinor, returnStepLabel, returnStepsDone } from "./orderLines";
import { inspectionState, returnAmount, returnLines, returnRefund, takeReturnStep, whole, type Inspection, type ReturnRow, type ReturnStep } from "./returnCase";
import { SectionCard, TextArea, TextField, SelectField, PrimaryButton, SecondaryButton, GhostButton, ConfirmDialog } from "./riso/components";
import { Glyph } from "./riso/bento";

export function ReturnWorkbench({ order, onUpdated, books }: { order: any; onUpdated: () => Promise<void>; books?: Record<string, any> }) {
  const saved = order.operations?.returnCase;
  const state = order.returnProgress?.state || "requested";
  const [instructions, setInstructions] = useState(saved?.instructions || "");
  const [inspection, setInspection] = useState<Inspection>({});
  const [busy, setBusy] = useState(false);
  const [confirmRefund, setConfirmRefund] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [confirmCloseApproved, setConfirmCloseApproved] = useState(false);
  const [confirmDecline, setConfirmDecline] = useState(false);
  const lines = returnLines(order);
  const { inspected, everythingBack, suggested, currency } = returnRefund(order);
  const [amount, setAmount] = useState(() => (suggested / 100).toFixed(2));
  const { minor: amountMinor, error: amountError } = returnAmount(order, amount);

  const run = async (action: ReturnStep) => {
    setBusy(true);
    try {
      await takeReturnStep(order, action, { instructions, inspection, amountMinor });
      toast.success(action === "refund" ? "Refund recorded; provider status determines completion." : action === "close" || action === "closed" ? "Request closed." : "Return updated.");
      await onUpdated();
    } catch (error: any) { toast.error(error.message || "Could not update return."); }
    finally { setBusy(false); }
  };
  const set = (index: number, patch: Partial<ReturnRow>) => setInspection(previous => ({ ...previous, [index]: { quantity: "", condition: "", ...(previous[index] as ReturnRow | undefined), ...patch } }));
  const { complete: completeInspection, missing } = inspectionState(lines, inspection);

  const stepsDone = returnStepsDone(state);
  // The strip below already says which step it is, so the line under the title keeps only what to do.
  const todo = returnStepLabel(state).replace(/^Step \d of \d — /, "").replace(" — ", ": ");
  const cover = (item: any) => {
    const photo = packingInfo(item || {}, books?.[item?.id]).photo;
    return photo ? <img className="rt-cover" src={photo} alt="" loading="lazy" /> : <span className="rt-cover" aria-hidden="true" />;
  };
  const closeButton = <GhostButton disabled={busy} onClick={() => setConfirmCloseApproved(true)}>Close return without a refund</GhostButton>;
  return <SectionCard title="Customer return" description={todo.charAt(0).toUpperCase() + todo.slice(1)}>
    <div className="rp-stack rt">
      {stepsDone >= 0 && <ol className="fw-return-steps" aria-label="Return progress">
        {RETURN_STEPS.map((name, i) => <li key={name} data-done={i < stepsDone || undefined} aria-current={i === stepsDone ? "step" : undefined}>
          <span className="fw-return-step-mark" aria-hidden>{i < stepsDone ? <Glyph k="✓" /> : i + 1}</span>{name}
          <span className="rp-sr-only">{i < stepsDone ? " (done)" : i === stepsDone ? " (current step)" : ""}</span>
        </li>)}
      </ol>}
      {order.customerRequest?.message && <figure className="rt-quote"><figcaption>Customer wrote</figcaption><blockquote>{order.customerRequest.message}</blockquote></figure>}
      {state === "requested" && <>
        <TextArea label="Instructions for the customer, or why you are declining" hint="Say where to send it, by when, and who pays postage. The customer reads this on their order page." maxLength={3000} value={instructions} onChange={event => setInstructions(event.target.value)} />
        {!lines.length && <p className="rp-hint">This order has no printed books to send back. Refund it from More order actions if you agree, then close the request.</p>}
        <div className="rt-actions">
          <PrimaryButton disabled={busy || !instructions.trim() || !lines.length} onClick={() => run("approved")}>Approve and publish instructions</PrimaryButton>
          <SecondaryButton disabled={busy || !instructions.trim()} onClick={() => setConfirmDecline(true)}>Decline with explanation</SecondaryButton>
          <GhostButton disabled={busy} onClick={() => setConfirmClose(true)}>Close request without a return</GhostButton>
        </div>
        {!instructions.trim() && lines.length > 0 && <p className="rp-hint" style={{ margin: 0 }}>Write the instructions (or your reason for declining) first.</p>}
      </>}
      {saved?.instructions && state !== "requested" && <figure className="rt-quote" data-from="you"><figcaption>You told the customer</figcaption><blockquote>{saved.instructions}</blockquote></figure>}
      {state === "approved" && <div className="rt-actions"><PrimaryButton disabled={busy} onClick={() => run("received")}>Record parcel received</PrimaryButton>{closeButton}</div>}
      {state === "received" && <>
        {lines.map((item: any) => <div key={item.index} className="rt-book" role="group" aria-label={item.title}>
          {cover(item)}
          <div className="rt-book-name"><strong>{item.title}</strong><span>{item.variantName ? `${item.variantName} · ` : ""}{item.quantity} ordered</span></div>
          <div className="rt-book-fields">
          <TextField label="Copies received" type="number" min={0} max={item.quantity} step={1} placeholder="Not entered" value={inspection[item.index]?.quantity ?? ""}
            error={whole(inspection[item.index]?.quantity) != null && Number(whole(inspection[item.index]?.quantity)) > Number(item.quantity) ? `At most ${item.quantity}.` : undefined}
            hint={whole(inspection[item.index]?.quantity) != null && Number(whole(inspection[item.index]?.quantity)) < Number(item.quantity) ? `${Number(item.quantity) - Number(whole(inspection[item.index]?.quantity))} not returned.` : undefined}
            onChange={event => set(item.index, { quantity: event.target.value })} />
          {whole(inspection[item.index]?.quantity) !== 0 && <SelectField label="Condition" value={inspection[item.index]?.condition || ""} onChange={event => set(item.index, { condition: event.target.value })}>
            <option value="">Choose condition</option><option value="resellable">Resellable: back to stock on refund</option><option value="damaged">Damaged: keep out of stock</option><option value="mixed">Mixed: say how many can be sold</option>
          </SelectField>}
          {inspection[item.index]?.condition === "mixed" && whole(inspection[item.index]?.quantity) !== 0 && <TextField label="Resellable copies to restock" type="number" min={0} max={item.quantity} step={1} placeholder="Not entered" value={inspection[item.index]?.restockQuantity ?? ""} onChange={event => set(item.index, { restockQuantity: event.target.value })} />}
          </div>
        </div>)}
        {missing > 0 && completeInspection && <p className="rp-hint" role="status">{missing} cop{missing === 1 ? "y" : "ies"} not returned, so this will be a partial return.</p>}
        <div className="rt-actions"><PrimaryButton disabled={busy || !completeInspection} onClick={() => run("inspected")}>Save inspection</PrimaryButton>{closeButton}</div>
      </>}
      {inspected.length > 0 && <ul className="rt-back">{inspected.map((line: any) => <li key={line.index} className="rt-book">
        {cover(order.items[line.index])}
        <div className="rt-book-name"><strong>{order.items[line.index]?.title}</strong><span>{line.quantity} of {line.ordered ?? order.items[line.index]?.quantity} back</span></div>
        <span className="rt-restock">{line.restockQuantity ?? (line.condition === "resellable" ? line.quantity : 0)} to restock on refund</span>
      </li>)}</ul>}
      {state === "inspected" && (everythingBack
        ? <div className="rt-actions"><PrimaryButton disabled={busy} onClick={() => setConfirmRefund(true)}>Refund and restock eligible copies</PrimaryButton>{closeButton}</div>
        : <>
          <TextField label={`Refund for the returned books (${currency})`} inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} error={amountError || undefined}
            hint={`Suggested from the returned books' prices: ${formatMinor(suggested, currency)}. Up to ${formatMinor(refundableMinor(order), currency)} can be refunded.`} />
          <div className="rt-actions"><PrimaryButton disabled={busy || !!amountError} onClick={() => setConfirmRefund(true)}>Refund returned books and restock eligible copies</PrimaryButton>{closeButton}</div>
        </>)}
      {["requested", "approved", "received"].includes(state) && <details className="rt-how"><summary>How refunds work here</summary><p>When every book comes back, the whole order is refunded, with shipping, tax and digital items. When only some come back, you refund what they're worth, and you can change the amount. Only copies you mark as resellable go back to stock.</p></details>}
      {state === "closed" && <p role="status" className="rt-end">Closed without a refund. Nothing was restocked.</p>}
      {state === "refund_pending" && <p role="status" className="rt-end">The provider is processing the refund. Inventory has already been handled; do not refund again.</p>}
      {state === "completed" && <p role="status" className="rt-end">Refund completed. Returned inventory has been handled once.</p>}
    </div>
    <ConfirmDialog open={confirmRefund}
      title={everythingBack ? "Refund the full order?" : "Refund the returned books?"}
      message={everythingBack
        ? "The full payment will be refunded. Inspected resellable physical copies will be returned to inventory once; damaged copies will stay out of stock. For cash or e-Transfer, send the money back first: this action only records the manual refund."
        : `${formatMinor(amountMinor || 0, currency)} will be refunded and the order stays paid. Inspected resellable copies go back to stock once. For cash or e-Transfer, send the money back first: this only records it.`}
      confirmLabel={everythingBack ? "Refund full order" : "Refund returned books"} onCancel={() => setConfirmRefund(false)} onConfirm={() => { setConfirmRefund(false); run("refund"); }} />
    <ConfirmDialog open={confirmCloseApproved} title="Close this return without a refund?" confirmLabel="Close return"
      message="Use this when the parcel never arrived or you decided not to refund. The request leaves Needs you and the customer is told it is closed. No money moves and nothing is restocked; you can still refund from More order actions later."
      onCancel={() => setConfirmCloseApproved(false)} onConfirm={() => { setConfirmCloseApproved(false); run("closed"); }} />
    <ConfirmDialog open={confirmDecline} title="Decline this return?" confirmLabel="Decline return"
      message="Your explanation is published on the customer's secure order tracking page and the request is closed. This can't be undone; no money moves and nothing is restocked."
      onCancel={() => setConfirmDecline(false)} onConfirm={() => { setConfirmDecline(false); run("rejected"); }} />
    <ConfirmDialog open={confirmClose} title="Close this request without a return?" confirmLabel="Close request"
      message="The customer's request is marked handled and can't be reopened. No money moves and nothing is restocked — refund from More order actions first if you agreed to one."
      onCancel={() => setConfirmClose(false)} onConfirm={() => { setConfirmClose(false); run("close"); }} />
  </SectionCard>;
}
