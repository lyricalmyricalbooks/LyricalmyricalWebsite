import { describe, expect, it } from "vitest";
import { checkoutTrouble, troubleFrom, troubleOf } from "./previewCheckoutTrouble";
import { getCopy } from "./storeCopy";
import { COPY_SCHEMA } from "./storeCopySchema";
import { previewPath } from "../../admin/studio/previewPaths";
import { previewRoute } from "../../admin/studio/studioWorkflow";

const KEYS = COPY_SCHEMA.find(g => g.group === "Checkout")!.fields.map(f => f.key);
const DESIGN = { copy: { coCardPaymentError: "Our own words" } };
const at = (state: string) => checkoutTrouble(state, DESIGN, { amount: "$9.00", title: "Night Pages" })!;
const said = (state: string) => { const t = at(state); return [t.notice?.text, t.code, t.giftCard, ...Object.values(t.fields || {})].filter(Boolean).join("\n"); };

describe("checkout with something wrong, in Studio", () => {
  it("shows each word it turns to, with every blank filled in", () => {
    const turned = KEYS.filter(k => troubleOf(k));
    expect(turned.length).toBeGreaterThan(45);
    for (const key of turned) {
      const state = troubleOf(key)!;
      if (state === "empty") { expect(at(state).empty).toBe(true); continue; }
      if (key.startsWith("coHold")) { if (key.startsWith("coHoldWarning")) { expect(at(state).holds).toHaveLength(1); continue; } }
      const words = said(state);
      expect(words, key).toContain(getCopy({ copy: { coCardPaymentError: "Our own words" } }, key).split("{")[0]);
      expect(words, key).not.toMatch(/\{\w+\}|undefined/);
    }
  });

  it("uses the shop's own words, and the tone a shopper gets", () => {
    expect(at("coCardPaymentError").notice).toEqual({ tone: "error", text: "Our own words" });
    expect(at("coPaymentCanceled").notice?.tone).toBe("info");
  });

  it("shows one box's own words at that box, and all of them together only when asked", () => {
    expect(Object.keys(at(troubleOf("coErrFieldZip")!).fields!)).toEqual(["zip"]);
    expect(Object.keys(at("missing").fields!)).toHaveLength(6);
    expect(troubleOf("coErrShippingFields")).toBe("coErrShippingFields");
  });

  it("leaves the form as it is for anything else", () => {
    for (const key of ["coPay", "coThanks", "coPreviousPaid", "coHaveCode", "coStripeConfigError"]) expect(troubleOf(key)).toBeUndefined();
    for (const q of ["", "?state=", "?state=paid", "?state=coPay", "?state=<b>"]) expect(troubleFrom(q)).toBeNull();
    expect(checkoutTrouble(null, DESIGN, { amount: "", title: "" })).toBeNull();
  });

  it("goes in the preview's address and comes back the same", () => {
    for (const trouble of ["empty", "missing", "coCardPaymentError"]) {
      const path = previewPath({ id: "cartPage" }, { pages: [], trouble });
      expect(previewRoute(`https://shop.example${path}&preview=true`, "/", {} as any)).toEqual({ templateId: "cartPage", trouble });
    }
  });
});
