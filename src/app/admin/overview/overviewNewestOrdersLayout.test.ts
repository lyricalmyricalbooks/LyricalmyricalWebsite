import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Newest orders: amount and status sit at the end of the row.
const css = readFileSync(new URL("../look/overview.css", import.meta.url), "utf8");

describe("Newest orders layout", () => {
  it("keeps the amount and status at the end of each order's row, with room for the name to shorten", () => {
    expect(css).toMatch(/\.rp-viz-orders \.rp-viz-rank-main \{[^}]*min-width: 0;/);
    expect(css).toMatch(/\.rp-viz-orders \.rp-viz-order-end \{[^}]*flex: 0 0 auto;[^}]*align-items: flex-end;/);
  });
  it("keeps the list a size container so its rules follow the panel's width", () => {
    expect(css).toMatch(/\.rp-viz-rank \{[^}]*container-type: inline-size;/);
  });
});
