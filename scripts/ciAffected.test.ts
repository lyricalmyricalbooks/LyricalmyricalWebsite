// Which checks a pull request runs (.github/scripts/affected.mjs).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { affected, BROWSER, CHECKS, graphOf } from "../.github/scripts/affected.mjs";

const on = (...files: string[]) =>
  Object.entries(affected(files.map(f => (f.includes("\t") ? f : `M\t${f}`)))).filter(([, run]) => run).map(([name]) => name).sort();
const all = Object.keys(CHECKS).sort();
const workflow = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");

describe("checks a pull request runs", () => {
  it("no list or a changed workflow runs everything", () => {
    expect(Object.values(affected([])).every(Boolean)).toBe(true);
    expect(on(".github/workflows/ci.yml")).toEqual(all);
    expect(on("docs/a.md", ".github/scripts/affected.mjs")).toEqual(all);
  });

  it("guides, plans and release notes run no browser check", () => {
    expect(on("docs/agent-notes/admin.md", "tasks/lessons.md", "CLAUDE.md", "src/app/admin/updates/2026-12-22-01-x.ts")).toEqual([]);
  });

  it("a storefront or checkout change runs every browser check", () => {
    for (const file of ["src/app/Checkout.tsx", "src/app/features/site/BookDetail.tsx", "src/styles/theme.css"]) {
      expect(on(file), file).toEqual(Object.keys(BROWSER).sort());
    }
  });

  it("a Studio change runs the Studio checks", () => {
    const checks = on("src/app/admin/studio/StudioEditor.tsx");
    expect(checks).toContain("studio_browser");
    expect(checks).toContain("studio_controls");
  });

  it("packages, build settings, public files and files nobody listed run every browser check", () => {
    for (const file of ["package.json", "pnpm-lock.yaml", "vite.config.ts", "public/robots.txt", "something-new.config.js"]) {
      for (const name of Object.keys(BROWSER)) expect(on(file), file).toContain(name);
    }
  });

  it("rules and functions run the rules, backup and checkout checks; packages run the advisory check", () => {
    expect(on("firestore.rules")).toEqual(["checkout", "rules"]);
    expect(on("functions/index.js")).toEqual(["checkout", "rules"]);
    expect(on("functions/giftCards.test.js")).toEqual(["rules"]);
    expect(on("functions/package-lock.json")).toEqual(["checkout", "packages", "rules"]);
    expect(on("scripts/checkout-rehearsal/shop.cjs")).toEqual(["checkout"]);
  });

  it("a deleted page file counts while files beside it are drawn", () => {
    expect(on("D\tsrc/app/features/site/GonePage.tsx")).toContain("storefront");
  });

  it("follows a real share of the shop, so a broken import reader can't quietly skip checks", () => {
    for (const name of Object.keys(BROWSER)) expect(graphOf(name).size, name).toBeGreaterThan(150);
  });

  it("ci.yml has a job for every check, and one gate that waits for every job", () => {
    for (const name of all) expect(workflow, name).toContain(`contains(needs.changes.outputs.run, ' ${name} ')`);
    const jobs = [...workflow.slice(workflow.indexOf("\njobs:")).matchAll(/^ {2}([a-z-]+):$/gm)].map(m => m[1]).filter(j => j !== "ready");
    const needs = workflow.match(/name: ready to merge[\s\S]*?needs: \[([^\]]+)\]/)?.[1].split(", ");
    expect(needs?.sort()).toEqual(jobs.sort());
  });
});
