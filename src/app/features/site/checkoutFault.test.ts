import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isShopFault } from "./checkoutFault";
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
    expect(checkout).toMatch(/trackCheckoutStep\("failed"\);[\s\S]{0,250}isShopFault\(err\)\) reportClientError\("script", err, "checkout"\)/);
  });
});
