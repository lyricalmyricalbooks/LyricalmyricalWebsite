import { getCopy, CopyError, copyErrorText } from "./storeCopy";

// Checkout's own "the payment could not be started" messages. Every other CopyError tells the shopper about their
// order (sold out, code expired, too many tries), which is the shop working as intended.
const FAULT_KEYS = new Set(["coStripeError", "coPaypalError", "coErrPaypalUrl", "coFreeOrderError", "coManualOrderError", "coErrOrderSave"]);
// Of those, the one where nothing can have been charged: the order was never saved, so no payment was asked for.
const NOTHING_CHARGED = "coErrOrderSave";

/** How long Pay waits for the order to be saved before saying it couldn't be. */
export const ORDER_SAVE_TIMEOUT_MS = 20_000;

/** Whether a failed Pay is the shop's fault, so the owner should hear about it (Shop errors and its alert). */
export function isShopFault(error: unknown): boolean {
  return error instanceof CopyError ? FAULT_KEYS.has(error.key) : true;
}

/**
 * Saves the order, or says plainly that it couldn't be saved: refused, offline, or no answer in time. The words never
 * mention the card (it was not contacted); the real reason stays on `cause` for the owner's error report.
 */
export async function saveOrder(create: () => Promise<string>, design: any, timeoutMs = ORDER_SAVE_TIMEOUT_MS): Promise<string> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      create(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("order_save_timeout")), timeoutMs); }),
    ]);
  } catch (cause) {
    throw Object.assign(new CopyError(design, "coErrOrderSave"), { cause });
  } finally {
    clearTimeout(timer);
  }
}

/** What Shop errors should record: the underlying failure when a friendlier message was put over it. */
export const faultDetail = (error: unknown): unknown => (error as { cause?: unknown } | null)?.cause ?? error;

/**
 * The notice above Pay. A refusal with its own explanation is shown as it is; only a failure that might have reached
 * the payment provider is followed by "check your order status before retrying".
 */
export function checkoutFailureText(error: unknown, design: any): string {
  const reason = copyErrorText(error, design, "coStripeError");
  if (error instanceof CopyError && (error.key === NOTHING_CHARGED || !isShopFault(error))) return reason;
  return getCopy(design, "coCheckoutFailed", { error: reason.replace(/[.\s]+$/, "") });
}
