// The shop's own files handed out by the server (shopFiles.js): what comes out, and what never does.
import { expect, test } from "vitest";
import { createRequire } from "module";
const { shopFiles } = createRequire(import.meta.url)("./shopFiles");

const answer = () => { const r = { headers: {}, set(k, v) { r.headers[k] = v; }, status(s) { r.code = s; return r; }, send(b) { r.body = b; return r; }, json(b) { r.body = b; return r; } }; return r; };
const stored = { "assets/fonts/2026/12/17-brand.woff2": { size: 4, type: "font/woff2" }, "assets/fonts/2026/12/17-big.ttf": { size: 9e6 }, "assets/media/m1/1-960w.webp": { size: 5, type: "image/webp" }, "assets/media/m1/1.svg": { size: 5, type: "image/svg+xml" } };
const asked = [];
const bucket = () => ({ file: (path) => ({
  getMetadata: async () => { asked.push(path); if (!stored[path]) throw Object.assign(new Error("none"), { code: 404 }); return [{ size: stored[path].size, contentType: stored[path].type }]; },
  download: async () => [Buffer.from("abcd")],
}) });
const files = (admin = true) => shopFiles({ bucket, requireAdmin: async (_q, res) => admin || (res.status(403).json({}), null) });

test("a font file is handed to any page and kept for a year", async () => {
  const res = answer(); await files().font({ method: "GET", query: { file: "2026/12/17-brand.woff2" } }, res);
  expect(res.code).toEqual(200); expect(res.headers["Access-Control-Allow-Origin"]).toEqual("*");
  expect(res.headers["Content-Type"]).toEqual("font/woff2"); expect(res.headers["Cache-Control"]).toMatch(/immutable/);
});
test("nothing but fonts in the fonts folder comes out", async () => {
  asked.length = 0;
  for (const file of ["../../digital-assets/book.pdf", "2026/12/../../../digital-assets/a.ttf", "2026/12/x.pdf", "", ["2026/12/a.pdf"]]) {
    const res = answer(); await files().font({ method: "GET", query: { file } }, res); expect(res.code).toEqual(404);
  }
  expect(asked).toEqual([]);
  const big = answer(); await files().font({ method: "GET", query: { file: "2026/12/17-big.ttf" } }, big); expect(big.code).toEqual(404);
  const gone = answer(); await files().font({ method: "GET", query: { file: "2026/12/gone.ttf" } }, gone); expect(gone.code).toEqual(404);
});
test("a library picture is for the owner only, and only a picture", async () => {
  const no = answer(); await files(false).libraryPhoto({ body: { path: "assets/media/m1/1-960w.webp" } }, no); expect(no.code).toEqual(403);
  const yes = answer(); await files().libraryPhoto({ body: { path: "assets/media/m1/1-960w.webp" } }, yes); expect(yes.body).toEqual({ type: "image/webp", data: Buffer.from("abcd").toString("base64") });
  for (const path of ["digital-assets/book.pdf", "assets/media/m1/../../../digital-assets/a.webp", "assets/media/m1/1.svg"]) { const res = answer(); await files().libraryPhoto({ body: { path } }, res); expect(res.code).toEqual(404); }
});
