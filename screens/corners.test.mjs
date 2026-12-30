// Admin and Studio corner sizes come from src/app/admin/riso/corners.css by name, never typed into a sheet.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const admin = path.join(root, "src/app/admin");
const NAMES = "src/app/admin/riso/corners.css";
const sheets = [...fs.readdirSync(admin, { recursive: true }).filter((f) => f.endsWith(".css")).map((f) => `src/app/admin/${f.split(path.sep).join("/")}`), "src/styles/adminCompat.css"].filter((f) => f !== NAMES);
const read = (f) => fs.readFileSync(path.join(root, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const corners = sheets.flatMap((file) => [...read(file).matchAll(/(?<![-\w])border(?:-[a-z]+)*-radius\s*:([^;}{]+)/g)].map((m) => ({ file, value: m[1].trim() })));

describe("admin corner sizes", () => {
  it("are never typed into a sheet (add a name to corners.css instead)", () => {
    expect(corners.length).toBeGreaterThan(500);
    // What is left once every named variable is taken out may only be 0, inherit and the like.
    const typed = corners.filter(({ value }) => /[1-9]/.test(value.replace(/var\(--[\w-]+\)/g, "").replace(/!important/, "")));
    expect(typed).toEqual([]);
  });
  it("uses only names that exist", () => {
    const made = new Set([...read(NAMES).matchAll(/(--corner-[\w]+)\s*:/g)].map((m) => m[1]));
    const used = corners.flatMap(({ value }) => value.match(/--corner-\w+/g) || []);
    expect([...new Set(used.filter((n) => !made.has(n)))]).toEqual([]);
  });
});
