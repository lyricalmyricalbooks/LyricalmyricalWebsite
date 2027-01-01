// The words a policy page can start from, and the limits at checkout (pure). Settings › General on a computer and the phone
// app both use it.
import type { PolicyKey } from "../features/site/policyPages";

export const POLICY_STARTERS: Record<PolicyKey, string> = {
  shipping: "We process orders within 1–3 business days of payment. Carrier transit time is additional and shown at checkout for your destination and selected service.\n\nYou will receive an email with tracking once your order ships. Digital titles are available to download immediately after payment.",
  returns: "Once an order has shipped it can't be returned. Until it ships, you can ask to cancel it from the order tracking page (the link is in your order confirmation email).\n\nIf your book arrives damaged or incorrect, contact us within 30 days of delivery and we will replace it or refund you.\n\nDigital downloads are non-refundable once accessed, unless the file is faulty.",
  privacy: "We collect only what we need to fulfil your order and, if you opt in, send you our newsletter: your name, email, shipping address and order details.\n\nPayments are processed by Stripe; we never see or store your card number. We do not sell your personal information. You can ask us to delete your data at any time.",
  terms: "By placing an order you agree that the details you provide are accurate and that you are authorised to use the payment method.\n\nPrices are shown in Canadian dollars unless stated otherwise. We may cancel and refund an order if a title is unavailable or a pricing error occurred.",
};

export const HOLD_LIMITS = [
  { key: "perBook", label: "Most copies of one book", hint: "Per shopper. Default 10.", max: 99, placeholder: "10" },
  { key: "units", label: "Most copies in total", hint: "Default 50.", max: 2000, placeholder: "50" },
  { key: "orders", label: "Most open checkouts", hint: "Default 3.", max: 50, placeholder: "3" },
] as const;
/** A typed limit as it is kept: a whole number, or "" for the default. */
export const holdLimit = (typed: string): number | "" => (typed === "" ? "" : Math.max(0, Math.floor(Number(typed))));
