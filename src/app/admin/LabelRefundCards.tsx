import "./look/orders.css";
import { Copy, ExternalLink } from "lucide-react";
import toast from "react-hot-toast";
import { businessDaysSince, labelRefunds, REFUND_BUSINESS_DAYS, refundLate, refundMessage, refundWords, REFUND_WINDOW_DAYS, unusedLabel } from "./labelRefunds";
import { SecondaryButton } from "./riso/components";

/** The postage of voided labels on one order. Late ones go above the next step with a message to send Shippo; the rest (waiting, back, turned down) sit below. */
export function LabelRefunds({ order, show }: { order: any; show: "late" | "rest" }) {
  const rows = labelRefunds(order).filter((entry) => refundLate(entry) === (show === "late"));
  if (!rows.length) return null;
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast.success("Message copied. Paste it to Shippo support."); }
    catch { toast.error("Couldn't copy. Select the message and copy it yourself."); }
  };
  return (
    <ul className="lr-list" aria-label={show === "late" ? "Late postage refunds" : "Postage of voided labels"}>
      {rows.map((entry, index) => {
        const words = refundWords(entry), late = refundLate(entry), days = businessDaysSince(entry.requestedAt);
        return (
          <li key={`${entry.transactionId || entry.trackingNumber}-${index}`} className="lr-card" data-state={late ? "late" : entry.state} role={late ? "status" : undefined}>
            <div className="lr-words">
              <strong>{words.title}</strong>
              <span>{words.detail}</span>
              {entry.trackingNumber && <small>Label {entry.trackingNumber}</small>}
            </div>
            {entry.state === "pending" && (
              <div className="lr-days">
                <b>{days}<small> {late ? `working days, usually up to ${REFUND_BUSINESS_DAYS}` : `of ${REFUND_BUSINESS_DAYS} working days`}</small></b>
                <span aria-hidden="true">{Array.from({ length: REFUND_BUSINESS_DAYS }, (_, i) => <i key={i} data-on={i < days || undefined} />)}</span>
              </div>
            )}
            {late && (
              <div className="lr-ask">
                <pre>{refundMessage(entry)}</pre>
                <div className="lr-actions">
                  <SecondaryButton size="sm" onClick={() => copy(refundMessage(entry))}><Copy size={15} aria-hidden /> Copy the message</SecondaryButton>
                  <a href="https://app.goshippo.com/orders" target="_blank" rel="noopener noreferrer">Open Shippo <ExternalLink size={14} aria-hidden /></a>
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** A label that was bought and never sent. Looks forgotten: how long is left to get the postage back. Otherwise a quiet note. */
export function UnusedLabelCard({ order, closed, busy, onVoid }: { order: any; closed: boolean; busy: boolean; onVoid: () => void }) {
  const unused = unusedLabel(order), number = order.trackingNumber || "";
  const button = <SecondaryButton size="sm" disabled={busy} onClick={onVoid}>Void label for a refund</SecondaryButton>;
  if (!unused) {
    return (
      <div className="op-alert" role="status">
        <strong>Unused label</strong>
        <p>
          {closed
            ? `This order is closed, but label ${number} was never used. Void it to get the postage back from Shippo.`
            : `Label ${number} hasn't left the shop. If it won't be used, void it to get the postage back.`}
        </p>
        <div className="op-alert-actions">{button}</div>
      </div>
    );
  }
  return (
    <div className="lr-card" data-state="late" role="status">
      <div className="lr-words">
        <strong>{`This ${unused.postage ? `${unused.postage} ` : ""}label ${closed ? "was never used" : "hasn't been used"}`}</strong>
        <span>{closed ? "The order is closed, so nothing will be sent with it. Void it by" : "If the parcel went, mark it as shipped. If you won't use the label, void it by"} {unused.lastDay} and Shippo gives the postage back.</span>
        {number && <small>Label {number}</small>}
      </div>
      <div className="lr-days">
        <b>{unused.daysLeft}<small> {unused.daysLeft === 1 ? "day" : "days"} left to void it</small></b>
        <span className="lr-left" aria-hidden="true"><i style={{ width: `${(unused.daysLeft / REFUND_WINDOW_DAYS) * 100}%` }} /></span>
      </div>
      <div className="lr-actions" data-quiet={closed ? undefined : true}>{button}</div>
    </div>
  );
}
