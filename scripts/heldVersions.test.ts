import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

// Dependabot's pnpm reads the held versions only from pnpm-workspace.yaml: kept in package.json alone, the shop updates it
// opened lost them and failed at the install.
test("the held versions are where the update robot reads them, the same list npm has", () => {
  const { pnpm, overrides, devDependencies } = JSON.parse(readFileSync("package.json", "utf8"));
  expect(pnpm, "pnpm settings belong in pnpm-workspace.yaml").toBeUndefined();
  const list = (file: string) => Object.fromEntries(
    [...(/^overrides:\n((?: {2}.+\n)+)/m.exec(readFileSync(file, "utf8"))?.[1] ?? "").matchAll(/^ {2}'?([^':]+)'?: '?([^'\n]+)'?$/gm)].map((m) => [m[1], m[2]]),
  );
  expect(overrides.vite).toBe(devDependencies.vite);
  expect(list("pnpm-workspace.yaml")).toEqual({ ...overrides, vite: "$vite" });
  expect(list("pnpm-lock.yaml")).toEqual(overrides);
});
