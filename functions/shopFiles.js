// The shop's own public files, handed out where a browser refuses to use them straight from Storage (30 December 2026).
// Storage sends no "any page may use this" header, and browsers insist on it for font files and for reading a photo's
// pixels.
//
//   shopFont      public: one of the owner's font files (assets/fonts/<year>/<month>/<file>), kept for a year by browsers
//   libraryPhoto  admin only: a picture of the Media library, for Studio's photo editor
"use strict";

const FONT_PATH = /^\d{4}\/\d{2}\/[a-z0-9][a-z0-9-]{0,90}\.(woff2|woff|ttf|otf)$/;
const FONT_TYPES = { woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", otf: "font/otf" };
const MAX_FONT_BYTES = 2 * 1024 * 1024;
const PHOTO_PATH = /^assets\/media\/[A-Za-z0-9_-]{1,60}\/[A-Za-z0-9_-][A-Za-z0-9._-]{0,119}$/;
const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_PHOTO_BYTES = 12 * 1024 * 1024;

function shopFiles({ bucket, requireAdmin, log = console }) {
  async function font(req, res) {
    res.set("Access-Control-Allow-Origin", "*");
    if (req.method !== "GET" && req.method !== "HEAD") return res.status(405).send("Method Not Allowed");
    const path = String(req.query?.file || ""), kind = FONT_PATH.exec(path)?.[1];
    const missing = () => { res.set("Cache-Control", "public, max-age=60"); return res.status(404).send("Not found"); };
    if (!kind) return missing();
    try {
      const file = bucket().file(`assets/fonts/${path}`);
      const [meta] = await file.getMetadata();
      if (Number(meta.size) > MAX_FONT_BYTES) return missing();
      const [bytes] = await file.download();
      // The file's name holds the moment it was added, so it never changes.
      res.set("Cache-Control", "public, max-age=31536000, immutable");
      res.set("Content-Type", FONT_TYPES[kind]);
      res.set("X-Content-Type-Options", "nosniff");
      return res.status(200).send(bytes);
    } catch (error) {
      if (error?.code === 404) return missing();
      log.error("shopFont failed:", error?.message || error);
      res.set("Cache-Control", "no-store");
      return res.status(503).send("Try again");
    }
  }

  async function libraryPhoto(req, res) {
    if (!(await requireAdmin(req, res))) return;
    const path = String(req.body?.path || "");
    const fail = (status, error) => res.status(status).json({ error });
    if (!PHOTO_PATH.test(path) || path.includes("..")) return fail(404, "That picture can't be found.");
    try {
      const file = bucket().file(path);
      const [meta] = await file.getMetadata();
      const type = String(meta.contentType || "").toLowerCase();
      if (!PHOTO_TYPES.has(type)) return fail(404, "Only JPG, PNG and WebP pictures can be edited here.");
      if (Number(meta.size) > MAX_PHOTO_BYTES) return fail(413, "That picture is too big to edit here.");
      const [bytes] = await file.download();
      return res.status(200).json({ type, data: Buffer.from(bytes).toString("base64") });
    } catch (error) {
      if (error?.code === 404) return fail(404, "That picture can't be found.");
      log.error("libraryPhoto failed:", error?.message || error);
      return fail(502, "The picture couldn't be opened. Try again in a minute.");
    }
  }
  return { font, libraryPhoto };
}

module.exports = { shopFiles, FONT_PATH, PHOTO_PATH };
