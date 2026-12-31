// Pictures of the shop's own pages and parts (designer from Colophon, step 4, 30 December 2026). One hidden copy of the real storefront
// is shown a design, and what it drew is kept as plain HTML: no scripts, nothing to click, nothing that can write. A
// picture is then a still frame scaled to its card (PagePicture.tsx), so twenty cards cost one storefront, not twenty.
import { deliverPreviewState, openInFrame, type buildPreviewState } from "./studioWorkflow";

/** `paper` is the page's own background, for a card taller than the part on it. */
export type Snap = { html: string; width: number; height: number; paper?: string };
type State = ReturnType<typeof buildPreviewState>;

export const PICTURE_WIDTH = 1280;
/** Parts are taken on a narrower page, so their words can be read on a card. */
export const PART_WIDTH = 1100;
const TALL = 900, TALLER = 1340;
const QUIET = 220, MOVING = 1500, EMPTY = 1200, LONGEST = 8000, FIRST_LOAD = 20000, IDLE = 60000;

const STILL = `*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}
html{overflow:hidden!important;scroll-behavior:auto!important}`;

const escapeAttr = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
const openTag = (el: Element, name = el.tagName.toLowerCase()) =>
  `<${name}${[...el.attributes].map(a => ` ${a.name}="${escapeAttr(a.value)}"`).join("")}>`;

function sheetText(el: HTMLStyleElement): string {
  if (el.textContent?.trim()) return el.textContent;
  try { return [...(el.sheet?.cssRules || [])].map(r => r.cssText).join("\n"); } catch { return ""; }
}

/** Everything on the page that decides how it looks, except what sits inside `inside` (that comes along with it). */
function headOf(doc: Document, inside: Element): string {
  const parts = [...doc.querySelectorAll<HTMLElement>("style,link[rel~=stylesheet]")].filter(el => !inside.contains(el)).map(el =>
    el instanceof doc.defaultView!.HTMLStyleElement ? `<style>${sheetText(el).replace(/<\/style/gi, "<\\/style")}</style>`
      : `<link rel="stylesheet" href="${escapeAttr((el as HTMLLinkElement).href)}">`);
  return `<meta charset="utf-8"><base href="${escapeAttr(doc.location.href)}">${parts.join("")}<style>${STILL}</style>`;
}

/** Parts sized by the screen (a full-screen opening) keep the size they had on a normal screen, however tall the card is. */
function screenSized(frame: HTMLIFrameElement, all: Element[]): Map<number, number> {
  const before = all.map(el => el.getBoundingClientRect().height);
  frame.style.height = `${TALLER}px`;
  const out = new Map<number, number>();
  all.forEach((el, i) => { if (Math.abs(el.getBoundingClientRect().height - before[i]) > 1) out.set(i, before[i]); });
  frame.style.height = `${TALL}px`;
  return out;
}

/** A still copy of `root` as it looks now. */
function stillCopy(frame: HTMLIFrameElement, root: Element): string {
  const win = frame.contentWindow! as Window & typeof globalThis;
  const all = [...root.querySelectorAll("*")], copy = root.cloneNode(true) as Element, copies = [...copy.querySelectorAll("*")];
  const sized = screenSized(frame, all), gone: Element[] = [];
  all.forEach((el, i) => {
    const to = copies[i] as HTMLElement, tag = el.tagName;
    // A photo still on its way loads in the copy by itself: the grey stand-in over it would stay for good.
    if (/^(SCRIPT|NOSCRIPT|TEMPLATE)$/.test(tag) || el.hasAttribute("data-fm-skeleton")) { gone.push(to); return; }
    if (tag === "IFRAME") { to.removeAttribute("src"); to.removeAttribute("srcdoc"); return; }
    if (tag === "VIDEO") to.removeAttribute("autoplay");
    if (/^(INPUT|TEXTAREA)$/.test(tag) && (el as HTMLInputElement).value) to.setAttribute("value", (el as HTMLInputElement).value);
    const cs = win.getComputedStyle(el);
    // Bars and pop-ups that float over the page say nothing about the page itself.
    if (cs.position === "fixed" && !el.closest("header")) { gone.push(to); return; }
    if (!to.style) return;
    // Caught before it had faded in, or before its photo arrived.
    const own = (el as HTMLElement).style;
    if (own?.opacity && Number(own.opacity) < 1 && (Number(own.opacity) < 0.02 || /translate|scale/.test(own.transform))) { to.style.opacity = "1"; to.style.transform = "none"; }
    if (tag === "IMG" && (el.hasAttribute("data-fm-fade") ? Number(cs.opacity) < 1 : !(el as HTMLImageElement).complete && Number(cs.opacity) < 0.1) && !el.closest(".fm-card-hover-photo") && !el.classList.contains("fm-card-hover-photo")) to.style.opacity = "1";
    const was = sized.get(i);
    if (was !== undefined) { to.style.height = `${was}px`; to.style.minHeight = "0"; to.style.maxHeight = "none"; }
  });
  gone.forEach(el => el.remove());
  return copy.outerHTML;
}

/** The page's colour behind a part. */
function paperOf(frame: HTMLIFrameElement, part: Element): string {
  const win = frame.contentWindow!, clear = /^(transparent|rgba\(0, 0, 0, 0\))$/;
  for (let el = part.parentElement; el; el = el.parentElement) {
    const color = win.getComputedStyle(el).backgroundColor;
    if (color && !clear.test(color)) return color;
  }
  return "";
}

function snapPage(frame: HTMLIFrameElement, width: number): Snap | null {
  // A short page leaves room below it on a tall card: that room is the page's own colour.
  const doc = frame.contentDocument!, main = doc.querySelector("main"), paper = main ? paperOf(frame, main) : "";
  return { html: `<!doctype html>${openTag(doc.documentElement)}<head>${headOf(doc, doc.body)}${paper ? `<style>html,body{background:${paper}!important}</style>` : ""}</head>${stillCopy(frame, doc.body)}</html>`, width, height: TALL, paper };
}

function snapPart(frame: HTMLIFrameElement, id: string): Snap | null {
  const doc = frame.contentDocument!, part = doc.querySelector(`[data-fm-section="${CSS.escape(id)}"]`);
  const height = part?.getBoundingClientRect().height || 0;
  // A bar that follows the shopper or a pop-up has no place of its own on the page.
  if (!part || height < 24) return null;
  let html = stillCopy(frame, part);
  for (let el = part.parentElement; el && el !== doc.documentElement; el = el.parentElement) {
    const shell = el.cloneNode(false) as HTMLElement;
    Object.assign(shell.style, { minHeight: "0", height: "auto", margin: "0", padding: "0", transform: "none", opacity: "1" });
    html = `${openTag(shell)}${html}</${el.tagName.toLowerCase()}>`;
  }
  const paper = paperOf(frame, part);
  return { html: `<!doctype html>${openTag(doc.documentElement)}<head>${headOf(doc, part)}<style>html,body{background:${paper}!important}</style></head>${html}</html>`, width: PART_WIDTH, height: Math.floor(height), paper };
}

/** Resolves once the page at `address` is the one drawn, has something on it and has stopped changing. A page that never
 *  stops (moving banners) or that is nearly empty (a bag with nothing in it) is taken a moment after it is there. */
function settled(frame: HTMLIFrameElement, address: string, wanted: () => boolean): Promise<void> {
  return new Promise(resolve => {
    const win = frame.contentWindow as Window & typeof globalThis, doc = frame.contentDocument!, start = Date.now();
    let timer = 0, here = 0;
    const drawn = () => { const at = doc.documentElement.dataset.pageDrawn; return at === undefined || at === address; };
    const has = () => (doc.querySelector("main")?.textContent || "").trim().length > 20;
    const over = () => !wanted() || Date.now() - start > LONGEST || (here > 0 && Date.now() - here > (has() ? MOVING : EMPTY));
    const check = () => { if (!here && drawn()) here = Date.now(); if ((here && has()) || over()) end(); else arm(); };
    const arm = () => { window.clearTimeout(timer); timer = window.setTimeout(check, QUIET); };
    const watch = new win.MutationObserver(() => { if (!here && drawn()) here = Date.now(); if (over()) end(); else arm(); });
    const end = () => { window.clearTimeout(timer); watch.disconnect(); resolve(); };
    watch.observe(doc.documentElement, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["class", "src", "data-page-drawn"] });
    arm();
  });
}

/** Looks while every part that slides or fades in as shoppers scroll has arrived; otherwise it counts as hidden. */
export function arrived<T>(doc: Document, look: () => T): T {
  const still = doc.createElement("style"), waiting = [...doc.querySelectorAll<HTMLElement>("[style*=opacity]")].filter(el => Number(el.style.opacity || 1) < 1 && (Number(el.style.opacity) < 0.02 || /translate|scale/.test(el.style.transform)));
  still.textContent = "*,*::before,*::after{animation:none!important;transition:none!important}";
  doc.head.append(still);
  const was = waiting.map(el => [el.style.opacity, el.style.transform]);
  waiting.forEach(el => { el.style.opacity = "1"; el.style.transform = "none"; });
  try { return look(); } finally { still.remove(); waiting.forEach((el, i) => { [el.style.opacity, el.style.transform] = was[i]; }); }
}

/** `wanted` is asked just before a picture is taken: a list that was closed takes no more. */
export type PageCamera = {
  /** The top of the page at `address`, as the shop would draw `state`. */
  page: (address: string, state: State, wanted?: () => boolean, width?: number) => Promise<Snap | null>;
  /** The parts with these ids on the page at `address`. One that has no place of its own on the page is null. */
  parts: (address: string, state: State, ids: string[], wanted?: () => boolean) => Promise<Record<string, Snap | null>>;
  /** Looks at the page at `address` drawn `width` wide, without taking a picture. */
  look: <T>(address: string, state: State, width: number, at: (doc: Document, win: Window) => T, wanted?: () => boolean) => Promise<T | null>;
  dispose: () => void;
};

/** `address` is a preview address (`?preview=true`). Work is done one page at a time, in order. */
export function createPageCamera(): PageCamera {
  let frame: HTMLIFrameElement | null = null, queue: Promise<unknown> = Promise.resolve(), idle = 0, over = false, stopWaiting: (() => void) | null = null;
  const drop = () => { frame?.remove(); frame = null; };

  const open = (address: string) => new Promise<boolean>(resolve => {
    const el = document.createElement("iframe");
    frame = el;
    const end = (ok: boolean) => { window.clearTimeout(timer); window.removeEventListener("message", onMessage); stopWaiting = null; resolve(ok); };
    stopWaiting = () => end(false);
    const onMessage = (e: MessageEvent) => { if (e.source === el.contentWindow && e.data?.type === "PREVIEW_READY") end(true); };
    const timer = window.setTimeout(() => end(false), FIRST_LOAD);
    window.addEventListener("message", onMessage);
    el.src = address; el.tabIndex = -1; el.title = "Pictures of your pages"; el.setAttribute("aria-hidden", "true"); el.setAttribute("data-studio-camera", "");
    // On screen but see-through: a browser holds back drawing and timers in a frame that is off it.
    Object.assign(el.style, { position: "fixed", left: "0", top: "0", width: `${PICTURE_WIDTH}px`, height: `${TALL}px`, border: "0", opacity: "0", pointerEvents: "none", zIndex: "-1" });
    el.inert = true;
    document.body.append(el);
  });

  const shoot = <T,>(address: string, state: State, width: number, take: (frame: HTMLIFrameElement) => T, wanted: () => boolean = () => true, samples = false): Promise<T | null> => {
    const run = async () => {
      if (over || !wanted()) return null;
      window.clearTimeout(idle);
      try {
        if (frame && !openInFrame(frame.contentWindow!, address)) drop();
        if (!frame && !await open(address)) { drop(); return null; }
        frame!.style.width = `${width}px`;
        const win = frame!.contentWindow as Window & typeof globalThis;
        // A page is pictured as shoppers get it; a part that is still empty shows its sample.
        const mode = samples ? "edit" : "browse";
        win.document.documentElement.dataset.studioMode = mode;
        win.dispatchEvent(new win.CustomEvent("studio:mode", { detail: mode }));
        deliverPreviewState(win, state, window.location.origin);
        const to = new URL(address);
        await settled(frame!, to.pathname + to.search, wanted);
        return over || !wanted() ? null : take(frame!);
      } catch (err) {
        console.warn("[Studio] a page picture could not be made", err);
        drop();
        return null;
      } finally { if (!over) idle = window.setTimeout(drop, IDLE); }
    };
    const next = queue.then(run, run);
    queue = next;
    return next;
  };

  return {
    page: (address, state, wanted, width = PICTURE_WIDTH) => shoot(address, state, width, f => snapPage(f, width), wanted),
    parts: async (address, state, ids, wanted) => (await shoot(address, state, PART_WIDTH, f => Object.fromEntries(ids.map(id => [id, snapPart(f, id)])), wanted, true)) || {},
    look: (address, state, width, at, wanted) => shoot(address, state, width, f => arrived(f.contentDocument!, () => at(f.contentDocument!, f.contentWindow!)), wanted),
    // A page still opening is given up at once: nothing of it may run after the designer has closed.
    dispose: () => { over = true; window.clearTimeout(idle); stopWaiting?.(); drop(); },
  };
}
