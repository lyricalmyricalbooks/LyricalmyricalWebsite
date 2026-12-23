// GENERATED from src/shared/shippingRates.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// What a shipping rate is called, costs and may not be, one copy for Settings › Shipping and the Assistant (src/shared/CLAUDE.md).
Object.defineProperty(exports, "__esModule", { value: true });
exports.RATE_TYPES = void 0;
exports.describeRatePrice = describeRatePrice;
exports.describeRateConditions = describeRateConditions;
exports.rateIssues = rateIssues;
exports.RATE_TYPES = [
    { id: "flat", label: "Base + per extra book", help: "Base covers the first book; each additional book adds the extra amount." },
    { id: "order", label: "Flat rate per order", help: "One price for the whole order, however many books." },
    { id: "weight", label: "By weight", help: "Base plus a price per kg of the cart. Set book weights (or an assumed weight) so this is accurate." },
    { id: "percent", label: "Percentage of order", help: "Base plus a percentage of the book subtotal — good for high-value or signed editions." },
    { id: "free", label: "Free shipping", help: "Always free. Combine with an order-total condition for a 'free over $X' option." },
];
const usd = (n) => `$${Number(n || 0).toFixed(2)}`;
/** Short plain-English price summary for the rates table. */
function describeRatePrice(rate) {
    const type = rate?.type || "flat";
    let text;
    if (type === "free")
        text = "Free";
    else if (type === "pickup")
        text = "Free pickup";
    else if (type === "order")
        text = `${usd(rate.base)} per order`;
    else if (type === "weight")
        text = `${usd(rate.base)} + ${usd(rate.perKg)}/kg`;
    else if (type === "percent")
        text = `${usd(rate.base)} + ${Number(rate.percent || 0)}% of books`;
    else
        text = `${usd(rate.base)} + ${usd(rate.additional)} per extra`;
    if (Number(rate?.handlingFee) > 0)
        text += ` + ${usd(rate.handlingFee)} handling`;
    if (Number(rate?.freeOver) > 0)
        text += ` · free over ${usd(rate.freeOver)}`;
    return text;
}
const has = (v) => v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v));
/** Plain-English conditions under which a rate is offered ("" = always). */
function describeRateConditions(rate) {
    const parts = [];
    const range = (lo, hi, fmt, label) => {
        if (has(lo) && has(hi))
            parts.push(`${label} ${fmt(lo)}–${fmt(hi)}`);
        else if (has(lo))
            parts.push(`${label} ≥ ${fmt(lo)}`);
        else if (has(hi))
            parts.push(`${label} ≤ ${fmt(hi)}`);
    };
    range(rate?.minPrice, rate?.maxPrice, usd, "order");
    range(rate?.minWeight, rate?.maxWeight, (n) => `${Number(n)}g`, "weight");
    range(rate?.minItems, rate?.maxItems, (n) => `${Number(n)}`, "items");
    return parts.join(" · ");
}
/** Extra rate-level configuration issues surfaced by summarizeShipping. */
function rateIssues(rate) {
    const out = [];
    const pair = (lo, hi, what) => { if (has(lo) && has(hi) && Number(lo) > Number(hi))
        out.push(`${what} minimum is higher than its maximum`); };
    pair(rate?.minPrice, rate?.maxPrice, "order total");
    pair(rate?.minWeight, rate?.maxWeight, "weight");
    pair(rate?.minItems, rate?.maxItems, "item count");
    if ((rate?.type === "weight") && !(Number(rate?.perKg) > 0) && !(Number(rate?.base) > 0))
        out.push("weight rate has no base or per-kg price");
    if ((rate?.type === "percent") && !(Number(rate?.percent) > 0) && !(Number(rate?.base) > 0))
        out.push("percentage rate has no percent or base price");
    return out;
}
