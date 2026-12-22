import { CopyError } from "./storeCopy";

// Checkout's own "the payment could not be started" messages. Every other CopyError tells the shopper about their
// order (sold out, code expired, too many tries), which is the shop working as intended.
const FAULT_KEYS = new Set(["coStripeError", "coPaypalError", "coErrPaypalUrl", "coFreeOrderError", "coManualOrderError"]);

/** Whether a failed Pay is the shop's fault, so the owner should hear about it (Shop errors and its alert). */
export function isShopFault(error: unknown): boolean {
  return error instanceof CopyError ? FAULT_KEYS.has(error.key) : true;
}
