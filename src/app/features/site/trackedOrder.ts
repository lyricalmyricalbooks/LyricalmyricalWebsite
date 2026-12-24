// What the tracking page may say about an order: the heading, the line under it, the steps and the word beside the
// total. Pure, so every state is tested without a browser (trackedOrder.test.ts).
import { openTradeInvoice } from "../../../shared/tradeOrder";
import { carrierLabel } from "../../lib/tracking";
import { spokenDays } from "./spokenDays";
import { orderStage, orderStep, shippingDays, stepDates, type OrderStage } from "./orderStatus";

type Copy = (key: string, vars?: Record<string, string | number>) => string;
export type TrackedStep = { name: string; note: string; at?: string; state: "done" | "now" | "next" };

const DIGITAL_FORMAT = /digital|ebook|e-book|epub|pdf|audiobook/i;
const isGiftCard = (line: any) => line?.giftCard === true;
const isDigital = (line: any) => isGiftCard(line) || line?.digital === true || line?.isDigital === true || DIGITAL_FORMAT.test(String(line?.format || ""));

/** "16 Dec" on a step, "18 December" in a sentence. */
export function dayMonth(at: string, month: "short" | "long"): string {
  const date = new Date(at);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en-GB", { day: "numeric", month }).format(date);
}

export const addressLine = (a: any): string => (a?.street
  ? [a.street, a.unit, [a.city, a.state, a.zip].filter(Boolean).join(" "), /^(ca|canada)$/i.test(String(a.country || "").trim()) ? "" : a.country].filter(Boolean).join(", ") : "");

/** A map only when the pickup place has a street: a city alone would point at the wrong door. */
export const mapLink = (a: any): string => (a?.street ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressLine(a))}` : "");

export function trackedOrder(order: any, c: Copy): {
  stage: OrderStage; method: string; step: number; steps: TrackedStep[]; headline: string; lead: string;
  totalLabel: string; nothingShips: boolean; sent: boolean;
} {
  const stage = orderStage(order);
  const step = orderStep(order);
  const method = order?.fulfillment?.method || "shipping";
  const status = String(order?.fulfillmentStatus || order?.status || "").toLowerCase();
  const items: any[] = order?.items || [];
  const nothingShips = items.length > 0 && items.every(isDigital) && !order?.shippingMethod && !order?.fulfillment;
  const sent = !nothingShips && (step >= 3 || (step === 2 && method !== "pickup"));
  const totalLabel = stage === "refunded" ? "accountRefunded" : order?.paymentStatus === "paid" ? "trackPaid"
    : openTradeInvoice(order) ? "trackOnInvoice" : stage === "cancelled" ? "summaryTotal" : "trackUnpaid";
  const base = { stage, method, step, nothingShips, sent, totalLabel };

  if (stage !== "active") {
    const headline = c(stage === "refunded" ? "trackHeadRefunded" : stage === "cancelled" ? "trackHeadCancelled" : "trackHeadUnpaid");
    return { ...base, steps: [], headline, lead: "" };
  }
  if (nothingShips) {
    const cardsOnly = items.every(isGiftCard);
    return { ...base, steps: [], headline: c(cardsOnly ? "trackHeadGiftCard" : "trackHeadDigital"), lead: c(cardsOnly ? "trackLeadGiftCard" : "trackLeadDigital") };
  }

  const carrier = carrierLabel(order?.trackingCarrier);
  const packing = step === 1 && status !== "ready_for_delivery";
  const names = [
    c(openTradeInvoice(order) ? "trackStepPlaced" : "trackStepPaid"),
    packing ? c("trackStepPacking") : c("trackStepProcessing"),
    ...(method === "pickup" ? [c("trackPickupReady"), c("trackCollected")]
      : [method === "local_delivery" || status === "out_for_delivery" ? c("trackOutForDelivery") : c("trackStepShipped"), c("trackStepDelivered")]),
  ];
  const dates = stepDates(order);
  const steps = names.map((name, i): TrackedStep => ({
    name,
    note: i === 2 && step >= 2 && method === "shipping" && carrier ? c("trackCarrier", { carrier }) : "",
    at: i <= step ? dates[i] : undefined,
    // The last step has nothing after it, so it is finished as soon as it is reached.
    state: i < step || step === 3 ? "done" : i === step ? "now" : "next",
  }));

  const raw = shippingDays(order);
  const days = raw ? spokenDays(raw, c("coDaysRange")) : "";
  let lead = "";
  if (step === 3) lead = c("trackLeadDone");
  else if (method === "pickup") lead = c(step === 2 ? "trackLeadReady" : "trackLeadPickup");
  else if (method === "local_delivery") lead = step === 2 ? "" : c("trackLeadPacking");
  else if (step === 2) {
    const shipped = order?.shippedAt ? dayMonth(order.shippedAt, "long") : "";
    lead = days && shipped ? c("trackLeadShipped", { days, date: shipped }) : days ? c("trackExpectedDays", { days }) : order?.shippingEstimate?.terms || (shipped ? c("trackLeadLeft", { date: shipped }) : "");
  } else lead = [c("trackLeadPacking"), days ? c("trackExpectedDays", { days }) : order?.shippingEstimate?.terms].filter(Boolean).join(" ");

  return { ...base, steps, headline: step === 0 ? c("trackHeadPaid") : step === 1 && !packing ? c("trackReadyForDelivery") : names[step], lead };
}
