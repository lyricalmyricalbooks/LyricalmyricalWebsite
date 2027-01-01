// A customer's return: what may be sent back, when the inspection is complete, what the refund is, and the one call each
// step makes. The order page (ReturnWorkbench.tsx) and the phone screen both go by this, so they can't disagree about money.
import { adminApi } from "./api";
import { isDigitalItem } from "./fulfillment";
import { chargedOf, formatMinor, parseMoneyToMinor, refundableMinor, returnedValueMinor } from "./orderLines";

export type ReturnRow = { quantity: string; condition: string; restockQuantity?: string };
export type Inspection = Record<number, ReturnRow>;
export type ReturnStep = "approved" | "rejected" | "received" | "inspected" | "closed" | "refund" | "close";
/** An empty box means "not entered yet", never zero. */
export const whole = (text: string | undefined) => (text != null && /^\d+$/.test(text.trim()) ? Number(text) : null);

/** The printed books of the order, each with its place in it. */
export const returnLines = (order: any): any[] => (order?.items || []).map((item: any, index: number) => ({ ...item, index })).filter((item: any) => !isDigitalItem({ ...item, format: item.format || item.variantName }));

const lineOk = (item: any, inspection: Inspection) => {
  const row = inspection[item.index];
  const qty = whole(row?.quantity);
  if (qty == null || qty > Number(item.quantity)) return false;
  if (qty === 0) return true;
  if (!["resellable", "damaged", "mixed"].includes(row?.condition || "")) return false;
  if (row?.condition !== "mixed") return true;
  const restock = whole(row.restockQuantity);
  return restock != null && restock <= qty;
};
/** Every line answered, and at least one copy back. `missing`: copies that didn't come back. */
export function inspectionState(lines: any[], inspection: Inspection): { complete: boolean; missing: number } {
  const back = lines.reduce((n, item) => n + (whole(inspection[item.index]?.quantity) || 0), 0);
  return {
    complete: lines.length > 0 && lines.every((item) => lineOk(item, inspection)) && back > 0,
    missing: lines.reduce((n, item) => n + Math.max(0, Number(item.quantity) - (whole(inspection[item.index]?.quantity) ?? Number(item.quantity))), 0),
  };
}

/** After the inspection: every copy back means the whole order is refunded; otherwise the returned books' value. */
export function returnRefund(order: any): { inspected: any[]; everythingBack: boolean; suggested: number; currency: string } {
  const saved = order?.operations?.returnCase, inspected: any[] = Array.isArray(saved?.inspection) ? saved.inspection : [];
  return {
    inspected,
    everythingBack: inspected.length > 0 && inspected.every((row: any) => Number(row.quantity) === Number(row.ordered ?? order.items?.[row.index]?.quantity)),
    suggested: returnedValueMinor(order, Object.fromEntries(inspected.map((row: any) => [row.index, Number(row.quantity) || 0]))),
    currency: chargedOf(order).currency,
  };
}
/** The amount typed for the returned books, and why it can't be that. */
export function returnAmount(order: any, amount: string): { minor: number | null; error: string } {
  const minor = parseMoneyToMinor(amount), most = refundableMinor(order);
  return { minor, error: minor == null || minor <= 0 ? "Enter an amount like 12.50." : minor > most ? `At most ${formatMinor(most, chargedOf(order).currency)}.` : "" };
}

/** Takes one step. Money only moves with "refund". */
export async function takeReturnStep(order: any, step: ReturnStep, { instructions = "", inspection = {}, amountMinor = null }: { instructions?: string; inspection?: Inspection; amountMinor?: number | null } = {}): Promise<void> {
  if (step === "refund") {
    await adminApi.refundOrder(order.id, returnRefund(order).everythingBack
      ? { reason: "Customer return", restock: true }
      : { reason: "Customer return (partial)", restock: true, amountMinor: amountMinor as number });
    return;
  }
  // Nothing to send back (e-book order, goodwill refund): close the request without a return.
  if (step === "close") { await adminApi.updateOrder(order.id, { customerRequest: { ...order.customerRequest, status: "handled", handledAt: new Date().toISOString() } }); return; }
  await adminApi.manageReturn(order.id, step, {
    instructions,
    inspection: returnLines(order).map((item: any) => {
      const row = inspection[item.index] || { quantity: "", condition: "" };
      return { index: item.index, quantity: whole(row.quantity), condition: row.condition, ...(row.condition === "mixed" ? { restockQuantity: whole(row.restockQuantity) } : {}) };
    }),
  });
}
