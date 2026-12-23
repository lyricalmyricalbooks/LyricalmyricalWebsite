// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { catalogText } from "./siteCatalog";
import { STYLE_GROUPS } from "../src/app/admin/studio/styleSchema";

it("the Assistant knows every control Studio and Notifications have", () => {
  const kept = readFileSync("functions/assistantSiteCatalog.json", "utf8");
  // Out of date? Run `pnpm run build:catalog` and commit the file.
  expect(kept === catalogText()).toBe(true);
});

it("spells out every fine-tuning control for every part and screen", () => {
  const { fine } = JSON.parse(readFileSync("functions/assistantSiteCatalog.json", "utf8"));
  const names = new Set<string>(fine.parts.flatMap((p: any) => fine.devices.flatMap((d: string) => Object.keys(fine.controls).filter(c => !p.without.includes(c)).map(c => `regions.${p.id}${{ desktop: "", tablet: "Tablet", mobile: "Mobile" }[d]}${c}`))));
  const real = STYLE_GROUPS.flatMap((g: any) => g.fields.map((f: any) => f.key)).filter((k: string) => k.startsWith("regions."));
  expect(real.filter((k: string) => !names.has(k))).toEqual([]);
  expect([...names].filter(k => !real.includes(k))).toEqual([]);
}, 20000);
