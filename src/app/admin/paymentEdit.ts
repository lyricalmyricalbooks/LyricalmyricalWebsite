// Ways to pay that are done by hand, and the little card pictures at the foot of the shop (pure). Settings › Payments on a
// computer and the phone app both use it.
export type ManualType = "bank" | "cod" | "custom";
export type ManualMethod = { id: string; type: ManualType; name: string; instructions: string; enabled: boolean };

/** What a new one starts with. Cash on delivery starts off: switch it on once you're ready to collect cash. */
export function newManualMethod(type: ManualType, shopEmail?: string): Omit<ManualMethod, "id"> {
  if (type === "bank") return { type, name: "Bank Deposit / e-Transfer", instructions: `Please send your Interac e-Transfer to ${shopEmail || "lyricalmyricalbooks@gmail.com"}. Use your order number as the transaction message.`, enabled: true };
  if (type === "cod") return { type, name: "Cash on Delivery (COD)", instructions: "Please prepare the exact amount of cash for your order. Our delivery agent will collect it upon delivery.", enabled: false };
  return { type, name: "Custom Payment Method", instructions: "Please follow these instructions to complete payment for your order.", enabled: true };
}
/** A changed method keeps its id and kind; one with no id is added at the end. */
export const withMethod = (methods: any[], m: Omit<ManualMethod, "id"> & { id?: string }): any[] => m.id
  ? methods.map((x) => (x.id === m.id ? { ...x, name: m.name, instructions: m.instructions, enabled: m.enabled } : x))
  : [...methods, { id: `manual_${Date.now()}`, type: m.type, name: m.name, instructions: m.instructions, enabled: m.enabled }];

/** Afterpay and Klarna aren't offered at checkout; shown only if an older save picked them. */
export const footerBadgeChoices = (picked: string[]) => [
  { id: "visa", label: "Visa" }, { id: "mastercard", label: "Mastercard" }, { id: "amex", label: "American Express" },
  { id: "paypal", label: "PayPal" }, { id: "applepay", label: "Apple Pay" }, { id: "googlepay", label: "Google Pay" },
  ...[{ id: "afterpay", label: "Afterpay" }, { id: "klarna", label: "Klarna" }].filter((b) => picked.includes(b.id)),
];
export const flipBadge = (picked: string[], id: string) => (picked.includes(id) ? picked.filter((b) => b !== id) : [...picked, id]);
