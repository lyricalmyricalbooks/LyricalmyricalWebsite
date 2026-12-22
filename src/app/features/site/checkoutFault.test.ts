import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { checkoutFailureText, faultDetail, isShopFault, saveOrder } from "./checkoutFault";
import { CopyError } from "./storeCopy";

describe("isShopFault", () => {
  it("reports an order the database refused, and a payment that could not start", () => {
    expect(isShopFault(new Error("Missing or insufficient permissions."))).toBe(true);
    expect(isShopFault(new CopyError({}, "coStripeError"))).toBe(true);
  });

  it("stays quiet when the shop is only telling the shopper about their order", () => {
    expect(isShopFault(new CopyError({}, "coErrMinItems", { count: 3 }))).toBe(false);
  });

  it("is wired into the Pay button's failure path", () => {
    const checkout = readFileSync(join(__dirname, "..", "..", "Checkout.tsx"), "utf8");
    expect(checkout).toMatch(/trackCheckoutStep\("failed"\);[\s\S]{0,250}isShopFault\(err\)\) reportClientError\("script", faultDetail\(err\), "checkout"\)/);
    expect(checkout.match(/adminApi\.createOrder\(/g)).toHaveLength(checkout.match(/saveOrder\(\(\) => adminApi\.createOrder\(/g)!.length);
  });
});

describe("an order that can't be saved", () => {
  it("says so without blaming the card, and keeps the real reason for the owner", async () => {
    const refused = new Error("Missing or insufficient permissions.");
    const err = await saveOrder(() => Promise.reject(refused), {}).catch(e => e);
    expect(isShopFault(err)).toBe(true);
    expect(faultDetail(err)).toBe(refused);
    expect(checkoutFailureText(err, {})).toMatch(/couldn’t save your order.*wasn’t charged/);
    expect(checkoutFailureText(err, {})).not.toMatch(/Stripe|order status/);
  });

  it("stops waiting for a connection that never answers", async () => {
    const err = await saveOrder(() => new Promise<string>(() => {}), {}, 5).catch(e => e);
    expect((faultDetail(err) as Error).message).toBe("order_save_timeout");
  });

  it("hands back the order number when it was saved", async () => {
    await expect(saveOrder(async () => "ABCD-1", {})).resolves.toBe("ABCD-1");
  });
});

describe("checkoutFailureText", () => {
  it("shows the shop's own refusal as it is", () => {
    const err = new CopyError({}, "coServerRefused", { reason: "Too many checkout attempts." });
    expect(checkoutFailureText(err, {})).toBe("We couldn’t place your order: Too many checkout attempts.");
  });

  it("asks to check the order only when a payment may have started, with one full stop", () => {
    expect(checkoutFailureText(new Error("boom"), {})).toBe("We couldn’t complete checkout: The card payment couldn’t be started. Check your order status before retrying.");
  });
});
