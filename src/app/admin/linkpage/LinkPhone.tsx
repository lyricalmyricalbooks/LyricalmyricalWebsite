// The owner's link page in a phone, as they build it: the real page, handed the cards before they are saved. It scrolls,
// and nothing in it leads anywhere (features/site/links/LinkPage.tsx stops the taps in a preview).
import { useEffect, useRef, useState } from "react";
import { LINK_PATH } from "../../../shared/linkPage";
import { deliverPreviewState, type buildPreviewState } from "../studio/studioWorkflow";

const WIDE = 390;

export function LinkPhone({ state, look }: { state: ReturnType<typeof buildPreviewState>; /** The card being changed: the picture scrolls to it. */ look: string | null }) {
  const box = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null);
  const [fit, setFit] = useState({ scale: 0, height: 0 });
  const [ready, setReady] = useState(false);
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => { const scale = el.clientWidth / WIDE; if (scale > 0) setFit({ scale, height: Math.ceil(el.clientHeight / scale) }); };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => { if (e.source === frame.current?.contentWindow && e.data?.type === "PREVIEW_READY") setReady(true); };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  useEffect(() => {
    const win = frame.current?.contentWindow;
    if (!ready || !win) return;
    // Typing settles first, so the page isn't redrawn on every letter.
    const t = setTimeout(() => {
      deliverPreviewState(win, state, window.location.origin);
      try { win.document.documentElement.style.scrollbarWidth = "none"; } catch { /* the frame is being replaced */ }
      setDrawn(true);
    }, drawn ? 200 : 0);
    return () => clearTimeout(t);
  }, [ready, state]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!drawn || !look) return;
    const t = setTimeout(() => {
      const win = frame.current?.contentWindow, card = win?.document.querySelector(`[data-cards="${look}"]`);
      if (win && card) win.scrollTo({ top: card.getBoundingClientRect().top + win.scrollY - 24, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }, 350);
    return () => clearTimeout(t);
  }, [look, drawn]);
  return (
    <div className="lkp-phone" data-ready={drawn || undefined}>
      <div ref={box} className="lkp-screen">
        {!drawn && <span className="lkp-wait" role="status">Drawing your page…</span>}
        {fit.scale > 0 && <iframe ref={frame} src={`${(import.meta.env.BASE_URL || "/").replace(/\/$/, "")}${LINK_PATH}?preview=true`} title="Your link page" tabIndex={-1} style={{ width: WIDE, height: fit.height, transform: `scale(${fit.scale})` }} />}
      </div>
    </div>
  );
}
