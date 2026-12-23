// The trade page's calls: one server action (`trade`), signed with the shop's own sign-in.
import { auth } from "../../../../lib/firebase";
import { functionFetch } from "../../../lib/functionsBase";
import { orderAccessHeaders } from "../../../lib/orderAccessClient";
import type { TradeAccount, TradeAddress, TradePlaced, TradeQuote } from "./tradePage";

/** `code` picks the words the shop reads (tradePage.errorKey); the server's own sentence is never shown. */
export class TradeApiError extends Error {
  constructor(public code: string, /** An earlier order that already took the money. */ public paidOrderId = "") { super(code); }
}

async function call<T>(step: string, body: Record<string, unknown> = {}, signal?: AbortSignal): Promise<T> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new TradeApiError("sign_in");
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST", signal, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: "trade", step, ...body }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new TradeApiError(String(data?.code || "default"));
  return data as T;
}

type Lines = { id: string; variantId: string | null; quantity: number }[];
export const tradeApi = {
  me: () => call<TradeAccount>("me"),
  apply: (details: { shop: string; contact: string; address: TradeAddress; website: string; taxNumber: string }) => call<TradeAccount>("apply", { details }),
  quote: (items: Lines, address: TradeAddress | undefined, delivery: string, signal: AbortSignal) => call<TradeQuote>("quote", { items, address, delivery }, signal),
  order: (body: { items: Lines; address?: TradeAddress; delivery: string; po: string; pay: "card" | "invoice"; requestId: string; total: number }) => call<TradePlaced>("order", body),

  /** A payment for an order just placed by card (the server prices it again; the webhook marks it paid). */
  async payment(orderId: string, key: string, returnUrl: string, previousOrderId?: string): Promise<{ clientSecret: string; amount: number; currency: string; stripeMode?: string }> {
    const response = await functionFetch("createStripeCheckoutSession", {
      method: "POST", headers: await orderAccessHeaders(orderId, key),
      body: JSON.stringify({ orderId, currency: "cad", returnUrl, paymentElement: true, previousOrderId }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.clientSecret) throw new TradeApiError(String(data?.code || "default"), String(data?.previousOrderId || ""));
    return data;
  },
  /** Asks the server whether an order's payment went through ("complete", "processing", …). */
  async paymentStatus(orderId: string, key: string, paymentIntentId?: string): Promise<string> {
    const response = await functionFetch("createStripeCheckoutSession", {
      method: "POST", headers: await orderAccessHeaders(orderId, key), body: JSON.stringify({ action: "status", orderId, paymentIntentId }),
    }).catch(() => null);
    const data = response?.ok ? await response.json().catch(() => null) : null;
    return String(data?.status || "");
  },
};
