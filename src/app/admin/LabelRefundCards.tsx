import { Copy, ExternalLink } from "lucide-react";
import toast from "react-hot-toast";
import { businessDaysSince, labelRefunds, REFUND_BUSINESS_DAYS, refundLate, refundMessage, refundWords } from "./labelRefunds";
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
