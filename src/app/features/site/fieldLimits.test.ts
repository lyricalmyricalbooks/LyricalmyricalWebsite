import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FIELD_MAX } from "./fieldLimits";

const root = join(__dirname, "..", "..", "..", "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("customer field lengths", () => {
  it("match what firestore.rules accepts, so a long value never sinks the order", () => {
    const rules = read("firestore.rules");
    const { email, phone, ...address } = FIELD_MAX;
    for (const [field, max] of Object.entries(address)) expect(rules).toContain(`shortText(a.get('${field}', ''), ${max})`);
    for (const [field, max] of Object.entries({ name: FIELD_MAX.name, email, phone })) {
      expect(rules).toContain(`textOk(c.${field}, ${max})`);
      expect(rules).toContain(`shortText(request.resource.data.get('${field}', ''), ${max})`);
    }
  });

  it("are set on every typed box at checkout and in the account's address form", () => {
    const checkout = read("src/app/features/site/CheckoutAddressStep.tsx");
    for (const line of checkout.split("\n").filter(l => /<(Address)?Field label/.test(l))) expect(line).toContain("maxLength={FIELD_MAX.");
    const account = read("src/app/features/site/Account.tsx");
    for (const field of ["name", "phone", "street", "city", "state", "zip", "country"]) expect(account).toContain(`maxLength={FIELD_MAX.${field}}`);
  });
});
