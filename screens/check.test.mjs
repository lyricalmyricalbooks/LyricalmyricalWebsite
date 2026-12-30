// Fails when the code can draw a screen that isn't on the kept list (screens/README.md).
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { listFile, listText, loadApp } from "./run.mjs";

describe.each(["admin", "studio", "storefront"])("every screen of the %s", (app) => {
  it("is on its list", { timeout: 60_000 }, async () => {
    const kept = new Set(fs.readFileSync(listFile(app), "utf8").replace(/\r/g, "").split("\n"));
    const missing = (await listText(await loadApp(app))).split("\n").filter((line) => !kept.has(line));
    expect(missing, `New screens. Add them with: node screens/run.mjs ${app} list --write`).toEqual([]);
  });
});
