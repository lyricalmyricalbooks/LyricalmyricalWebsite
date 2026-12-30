// The photo editor in Studio › Media (30 December 2026).
// Turn, flip, crop to a shape (around the picture's focal point) and lighten, add contrast or colour. The same
// drawing makes the preview and the saved file, so what the owner sees is what gets saved. The saved file goes
// through the library's normal upload (mediaUpload.ts), which makes every size again.
import { auth } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";
import type { MediaItem } from "./mediaLibrary";

export type CropShape = "original" | "square" | "portrait" | "landscape" | "wide" | "other";
export type PhotoEdit = {
  /** Quarter turns clockwise, 0–3. */
  turns: number;
  flip: boolean;
  shape: CropShape;
  /** Width and height of an "other" shape, e.g. 5 × 2. */
  ratioW: number;
  ratioH: number;
  /** −50 … 50, 0 is unchanged. */
  brightness: number;
  contrast: number;
  colour: number;
};

export const NO_EDIT: PhotoEdit = { turns: 0, flip: false, shape: "original", ratioW: 3, ratioH: 2, brightness: 0, contrast: 0, colour: 0 };

/** Crop shapes, in the order Studio offers them ("Other" takes your own width and height). */
export const CROP_SHAPES: { id: CropShape; label: string; ratio: number }[] = [
  { id: "original", label: "As it is", ratio: 0 },
  { id: "square", label: "Square", ratio: 1 },
  { id: "portrait", label: "Portrait 4:5", ratio: 4 / 5 },
  { id: "landscape", label: "Landscape 3:2", ratio: 3 / 2 },
  { id: "wide", label: "Wide 16:9", ratio: 16 / 9 },
  { id: "other", label: "Other", ratio: 0 },
];

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const slider = (n: unknown) => clamp(Math.round(Number(n) || 0), -50, 50);

/** The edit with every value in range (bad numbers become "unchanged"). Pure. */
export function cleanEdit(e: Partial<PhotoEdit>): PhotoEdit {
  const shape = CROP_SHAPES.some(s => s.id === e.shape) ? e.shape as CropShape : "original";
  const side = (n: unknown, d: number) => { const v = Math.round(Number(n)); return v >= 1 && v <= 100 ? v : d; };
  return {
    turns: ((Math.round(Number(e.turns) || 0) % 4) + 4) % 4,
    flip: e.flip === true,
    shape,
    ratioW: side(e.ratioW, NO_EDIT.ratioW),
    ratioH: side(e.ratioH, NO_EDIT.ratioH),
    brightness: slider(e.brightness),
    contrast: slider(e.contrast),
    colour: slider(e.colour),
  };
}

export const isUnchanged = (e: PhotoEdit) => {
  const c = cleanEdit(e);
  return !c.turns && !c.flip && c.shape === "original" && !c.brightness && !c.contrast && !c.colour;
};

/** Width ÷ height the crop asks for, or 0 for no crop. Pure. */
export function shapeRatio(e: PhotoEdit): number {
  if (e.shape === "other") return e.ratioW / e.ratioH;
  return CROP_SHAPES.find(s => s.id === e.shape)?.ratio || 0;
}

/** Size of the picture once turned. Pure. */
export const turnedSize = (w: number, h: number, turns: number) => (turns % 2 ? { w: h, h: w } : { w, h });

/** A focal point (0–100 % of the original) where it lands once the picture is turned and flipped. Pure. */
export function turnedFocal(x: number, y: number, turns: number, flip: boolean): { x: number; y: number } {
  let p = { x, y };
  for (let i = 0; i < turns % 4; i++) p = { x: 100 - p.y, y: p.x };
  return flip ? { x: 100 - p.x, y: p.y } : p;
}

/**
 * The part kept by a crop of the turned picture (w × h): the biggest box of the asked shape, centred on the focal
 * point as far as the edges allow. Pure.
 */
export function cropBox(w: number, h: number, ratio: number, focalX = 50, focalY = 50): { x: number; y: number; w: number; h: number } {
  if (!(ratio > 0) || !(w > 0) || !(h > 0)) return { x: 0, y: 0, w, h };
  let cw = w; let ch = Math.round(w / ratio);
  if (ch > h) { ch = h; cw = Math.round(h * ratio); }
  const x = clamp(Math.round((focalX / 100) * w - cw / 2), 0, w - cw);
  const y = clamp(Math.round((focalY / 100) * h - ch / 2), 0, h - ch);
  return { x, y, w: cw, h: ch };
}

/** The canvas filter for the light and colour sliders. Pure. */
export function editFilter(e: PhotoEdit): string {
  const pct = (n: number) => `${100 + n * 2}%`;
  const parts = [
    e.brightness ? `brightness(${pct(e.brightness)})` : "",
    e.contrast ? `contrast(${pct(e.contrast)})` : "",
    e.colour ? `saturate(${pct(e.colour)})` : "",
  ].filter(Boolean);
  return parts.join(" ") || "none";
}

/** The focal point inside the cropped picture, so sections keep the same part in view. Pure. */
export function focalAfter(item: Pick<MediaItem, "focalX" | "focalY">, w: number, h: number, e: PhotoEdit): { focalX: number; focalY: number } {
  const t = turnedSize(w, h, e.turns);
  const f = turnedFocal(item.focalX ?? 50, item.focalY ?? 50, e.turns, e.flip);
  const box = cropBox(t.w, t.h, shapeRatio(e), f.x, f.y);
  const at = (p: number, size: number, start: number, length: number) => clamp(Math.round((((p / 100) * size - start) / length) * 100), 0, 100);
  return { focalX: at(f.x, t.w, box.x, box.w), focalY: at(f.y, t.h, box.y, box.h) };
}

/**
 * Draws the edited picture. `maxEdge` shrinks it (the preview); the saved file keeps full size. Browser only.
 */
export function drawEdit(img: CanvasImageSource & { naturalWidth?: number; naturalHeight?: number; width: number; height: number }, e: PhotoEdit, focal: { x: number; y: number }, maxEdge = 0): HTMLCanvasElement {
  const iw = img.naturalWidth || img.width; const ih = img.naturalHeight || img.height;
  const t = turnedSize(iw, ih, e.turns);
  const f = turnedFocal(focal.x, focal.y, e.turns, e.flip);
  const box = cropBox(t.w, t.h, shapeRatio(e), f.x, f.y);
  const scale = maxEdge > 0 ? Math.min(1, maxEdge / Math.max(box.w, box.h)) : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(box.w * scale)); canvas.height = Math.max(1, Math.round(box.h * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't edit pictures. Try another browser.");
  ctx.imageSmoothingQuality = "high";
  ctx.filter = editFilter(e);
  ctx.scale(scale, scale);
  ctx.translate(-box.x, -box.y);
  // Turn and flip around the turned picture's centre, then draw the original into it.
  ctx.translate(t.w / 2, t.h / 2);
  if (e.flip) ctx.scale(-1, 1);
  ctx.rotate((e.turns * Math.PI) / 2);
  ctx.drawImage(img, -iw / 2, -ih / 2, iw, ih);
  return canvas;
}

/** The edited picture as a file for the library's upload. Browser only. */
export function editedFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
  const base = (name.replace(/\.[^.]+$/, "") || "photo").slice(0, 60);
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (!blob) { reject(new Error("The edited picture couldn't be made. Try again.")); return; }
    const type = blob.type || "image/png";
    resolve(new File([blob], `${base}-edited.${type === "image/webp" ? "webp" : type === "image/jpeg" ? "jpg" : "png"}`, { type }));
  }, "image/webp", 0.92));
}

const load = (src: string, crossOrigin: boolean) => new Promise<HTMLImageElement>((resolve, reject) => {
  const img = new Image();
  if (crossOrigin) img.crossOrigin = "anonymous";
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error("The picture couldn't be opened."));
  img.src = src;
});

const readable = (img: HTMLImageElement) => {
  const c = document.createElement("canvas"); c.width = 1; c.height = 1;
  try { c.getContext("2d")?.drawImage(img, 0, 0, 1, 1); c.getContext("2d")?.getImageData(0, 0, 1, 1); return true; } catch { return false; }
};

/** Brings a library picture through the shop's own server, for a browser that may not read its pixels from Storage. */
async function fetchLibraryPicture(path: string): Promise<File> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("Sign in again as the shop administrator.");
  let res: Response;
  try {
    res = await functionFetch("createStripeCheckoutSession", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ action: "libraryPhoto", path }) });
  } catch { throw new Error("Couldn't reach the shop's server. Check your connection and try again."); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.data) throw new Error(typeof data?.error === "string" && data.error ? data.error : "The picture couldn't be opened. Try again in a minute.");
  const bin = atob(String(data.data)), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], "picture", { type: String(data.type || "image/webp") });
}

/**
 * The library picture's largest copy, opened so its pixels can be read: straight from storage when the browser allows
 * it, otherwise brought through the shop's server (functions/shopFiles.js `libraryPhoto`). Browser only.
 */
export async function openForEditing(item: MediaItem): Promise<HTMLImageElement> {
  const big = [...(item.variants || [])].sort((a, b) => (b.w || 0) - (a.w || 0))[0];
  if (!big?.url) throw new Error("This picture has no file to edit.");
  try {
    const img = await load(big.url, true);
    if (readable(img)) return img;
  } catch { /* fall through to the server */ }
  if (!big.path) throw new Error("This picture can't be edited here. Upload it again, then edit it.");
  const file = await fetchLibraryPicture(big.path);
  const url = URL.createObjectURL(file);
  try { return await load(url, false); } finally { setTimeout(() => URL.revokeObjectURL(url), 60_000); }
}
