export { validateDiscountDraft } from "../../shared/discountValidation";

/**
 * The dialog's form for a saved discount. Saved records keep empty fields as null ("no usage limit"); the form keeps
 * them as its blank defaults (`empty`), so editing a code with no limit isn't refused as a limit of 0 and an older
 * record's missing text reads as empty.
 */
export function draftFrom(initial: Record<string, any>, empty: Record<string, any>): Record<string, any> {
  return {
    ...empty,
    ...Object.fromEntries(Object.entries(initial).filter(([, v]) => v != null)),
    method: initial.method === "automatic" ? "automatic" : "code",
  };
}

/** A new discount's form, blank. */
export const EMPTY_DISCOUNT: any = {
  code: "", type: "percentage", value: 10, isActive: true, startDate: "", expiryDate: "", minOrderAmount: "", minQuantity: "", maxDiscountAmount: "",
  usageLimit: "", onePerCustomer: false, appliesTo: "all", selectedCategories: [], selectedProducts: [],
  allowedEmailDomains: "", allowedCustomerEmails: "", description: "", buyQuantity: 1, getQuantity: 1,
  getDiscountValue: 100, tiers: [{ minSpend: 0, value: 0, type: "percentage" }],
  method: "code", title: "", giftBookId: "", giftVariantId: "",
};

/** What is saved from the form: text becomes numbers, and what the chosen type doesn't use is left out. */
export function discountPayload(form: any): any {
  const automatic = form.method === "automatic";
  return {
    ...form,
    method: automatic ? "automatic" : "code",
    // Automatic offers have no code, so they can never be typed in at checkout.
    code: automatic ? "" : String(form.code || "").toUpperCase().trim(),
    title: automatic ? String(form.title || "").trim() : "",
    giftBookId: form.type === "gift" ? form.giftBookId || null : null,
    giftVariantId: form.type === "gift" ? form.giftVariantId || null : null,
    onePerCustomer: automatic ? false : !!form.onePerCustomer,
    value: form.type === "freeship" || form.type === "gift" ? 0 : Number(form.value) || 0,
    minOrderAmount: form.minOrderAmount !== "" ? Number(form.minOrderAmount) : null,
    minQuantity: form.minQuantity !== "" ? Number(form.minQuantity) : null,
    maxDiscountAmount: form.maxDiscountAmount !== "" && form.maxDiscountAmount != null && form.type !== "freeship" && form.type !== "gift" ? Number(form.maxDiscountAmount) : null,
    usageLimit: form.usageLimit !== "" ? Number(form.usageLimit) : null,
    selectedCategories: form.appliesTo === "categories" ? (form.selectedCategories || []) : [],
    selectedProducts: form.appliesTo === "products" ? (form.selectedProducts || []) : [],
    allowedEmailDomains: automatic ? "" : form.allowedEmailDomains || "",
    allowedCustomerEmails: automatic ? "" : form.allowedCustomerEmails || "",
    buyQuantity: form.type === "bogo" ? (Number(form.buyQuantity) || 1) : null,
    getQuantity: form.type === "bogo" ? (Number(form.getQuantity) || 1) : null,
    getDiscountValue: form.type === "bogo" ? Number(form.getDiscountValue ?? 100) : null,
    tiers: form.type === "tiered" ? (form.tiers || []) : null,
  };
}
