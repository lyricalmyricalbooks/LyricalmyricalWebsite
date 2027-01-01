import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Google stops running a Node.js version for Cloud Functions some months after its end of life. These dates come from
// firebase-tools' runtime table (lib/deploy/functions/runtimes/supported/types.js, checked 4 December 2026). This test
// fails four months before the runtime the Functions use is deprecated, so the move to the next Node.js version is a
// planned pull request instead of a deploy that suddenly refuses. When it fails: move firebase.json, the Functions'
// engines and every workflow's node-version to the next supported version, and add its dates here.
const DEPRECATION: Record<string, string> = {
  nodejs22: "2027-04-30",
  nodejs24: "2028-04-30",
};
const WARN_DAYS = 120;

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("Cloud Functions runtime stays supported", () => {
  const runtime: string = JSON.parse(read("firebase.json")).functions[0].runtime;
  const engines = JSON.parse(read("functions/package.json")).engines?.node;

  it("firebase.json and the Functions package name the same Node.js version", () => {
    expect(runtime).toBe(`nodejs${engines}`);
  });

  it("every workflow builds and tests with that same Node.js version", () => {
    for (const file of ["ci.yml", "deploy-firebase.yml", "deploy-pages.yml"]) {
      const versions = [...read(`.github/workflows/${file}`).matchAll(/node-version:\s*(\d+)/g)].map(m => m[1]);
      expect(versions.length, file).toBeGreaterThan(0);
      for (const v of versions) expect(v, file).toBe(String(engines));
    }
  });

  it(`is not within ${WARN_DAYS} days of Google deprecating it`, () => {
    const date = DEPRECATION[runtime];
    expect(date, `add ${runtime}'s deprecation date to this test`).toBeTruthy();
    // The real date, also in the year-ahead run (shiftedClock.ts moves Date, not performance): there this warning would
    // come 16 months early and, every Monday, keep the weekly check from reaching the live shop.
    const today = performance.timeOrigin + performance.now();
    const daysLeft = (Date.parse(`${date}T00:00:00Z`) - today) / 864e5;
    expect(daysLeft, `${runtime} is deprecated on ${date}: move the Functions to the next Node.js version`).toBeGreaterThan(WARN_DAYS);
  });
});
