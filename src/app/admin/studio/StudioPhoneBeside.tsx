// The same page on a phone, beside the computer one, while the header or the footer is being shaped (31 December 2026).
// Its links work like on the shop, so the phone's menu can be opened and tried. It only shows: nothing is edited here.
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { Smartphone, X } from "lucide-react";
import { mobileNavStyle } from "../../features/site/MobileStorefrontNav";
import { chosenHeaderLayout, headerLayout, headerShape } from "../../features/site/headerLayout";
import { PREVIEW_BRIDGE_SOURCE } from "./previewBridge";
import { deliverPreviewState, type buildPreviewState } from "./studioWorkflow";

type State = ReturnType<typeof buildPreviewState>;
export type PhoneBesideHandle = { show: (state: State) => void };
const PHONE = 390;

/** Room for the page and a phone beside it: anything narrower keeps the whole width for the page. */
const ROOMY = "(min-width: 1280px)";
export function useRoomBeside(): boolean {
  const [roomy, setRoomy] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(ROOMY).matches);
  useEffect(() => {
    const media = window.matchMedia?.(ROOMY);
    if (!media) return;
    const on = () => setRoomy(media.matches);
    on(); media.addEventListener("change", on);
    return () => media.removeEventListener("change", on);
  }, []);
  return roomy;
}

/** Whether phones get a menu that opens; the row of links across the top has nothing to open. */
export const phoneMenuOpens = (look: any): boolean => headerLayout(look) === "minimal" || !!headerShape(headerLayout(look)) || (look?.showMobileNavigation !== false && (mobileNavStyle(look) === "menu" || (mobileNavStyle(look) === "icon" && (headerLayout(look) !== "classic" || !!chosenHeaderLayout(look)))));

export function StudioPhoneBeside({ ref, src, look, part, latest, onClose }: {
  ref: Ref<PhoneBesideHandle>; src: string; look: any; part: "header" | "footer";
  /** The page as it is now, for a phone that has just loaded. */
  latest: () => State | null; onClose: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null), screen = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.7), [ready, setReady] = useState(false), [menu, setMenu] = useState(true);
  const opens = part === "header" && phoneMenuOpens(look), open = opens && menu;
  const post = useCallback((message: any) => { try { frame.current?.contentWindow?.postMessage(message, window.location.origin); } catch { /* still loading */ } }, []);
  useImperativeHandle(ref, () => ({ show: state => deliverPreviewState(frame.current?.contentWindow, state, window.location.origin) }), []);
  const aim = useRef(() => {});
  aim.current = () => {
    post({ type: "OPEN_OVERLAY", overlay: open ? "menu" : "close" });
    if (part === "footer") { post({ type: "SELECT_NODE", key: "r:footerPanel", scroll: true }); post({ type: "SELECT_NODE", key: null }); }
  };
  useLayoutEffect(() => {
    const el = screen.current;
    if (!el) return;
    const measure = () => { if (el.clientWidth) setScale(el.clientWidth / PHONE); };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  useEffect(() => { setReady(false); }, [src]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow || e.data?.type !== "PREVIEW_READY") return;
      const state = latest();
      if (state) deliverPreviewState(frame.current?.contentWindow, state, window.location.origin);
      post({ type: "STUDIO_MODE", mode: "browse" });
      setReady(true);
      aim.current();
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [latest, post]);
  useEffect(() => { if (ready) aim.current(); }, [open, part, ready]);
  const addBridge = () => {
    try {
      const doc = frame.current?.contentDocument;
      if (!doc) return;
      const script = doc.createElement("script");
      script.textContent = PREVIEW_BRIDGE_SOURCE;
      doc.head.appendChild(script);
    } catch { /* the page beside it says when the preview can't load */ }
  };
  return <section className="studio-phone-beside" aria-label="On phones" data-studio-phone-beside={open ? "menu" : "page"}>
    <div className="studio-phone-beside-top">
      <h2>On phones</h2>
      {opens && <div className="studio-segments" role="group" aria-label="What the phone shows">
        <button type="button" aria-pressed={!menu} onClick={() => setMenu(false)}>Page</button>
        <button type="button" aria-pressed={menu} onClick={() => setMenu(true)}>Menu</button>
      </div>}
      <button type="button" className="studio-phone-beside-close" aria-label="Hide the phone" title="Hide the phone" onClick={onClose}><X size={16} aria-hidden="true" /></button>
    </div>
    <div className="studio-phone-beside-screen" ref={screen} data-loading={!ready || undefined}>
      <iframe ref={frame} key={src} src={src} title="The page on a phone" tabIndex={-1} onLoad={addBridge} style={{ width: PHONE, height: `${100 / scale}%`, transform: `scale(${scale})` }} />
    </div>
  </section>;
}

/** Brings the phone back after it was hidden. */
export const ShowPhoneBeside = ({ onShow }: { onShow: () => void }) => <button type="button" className="studio-phone-beside-show" onClick={onShow}><Smartphone size={16} aria-hidden="true" />See it on a phone</button>;
