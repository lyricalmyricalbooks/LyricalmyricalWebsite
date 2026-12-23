// Signing in to the trade page: Google, or a link by email. No password anywhere.
import { useEffect, useRef, useState } from "react";
import { GoogleAuthProvider, isSignInWithEmailLink, sendSignInLinkToEmail, signInWithEmailLink, signInWithPopup } from "firebase/auth";
import { auth, googleProvider } from "../../../../lib/firebase";
import { Field, LabelsAbove } from "../CheckoutFields";
import { finishEmailLinkSignIn } from "../emailLinkSignIn";
import { FIELD_MAX } from "../fieldLimits";
import { regionProps } from "../storefrontRegions";
import { ActionButton, Problem, type Copy } from "./TradeParts";

const SAVED = "emailForSignIn";
const saved = { get: () => { try { return localStorage.getItem(SAVED) || ""; } catch { return ""; } },
  set: (v: string) => { try { if (v) localStorage.setItem(SAVED, v); else localStorage.removeItem(SAVED); } catch { /* storage blocked: the shop types it again */ } } };

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path style={{ fill: "var(--google-red, #EA4335)" }} d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.500 5.400 2.600 13.200l7.900 6.200C12.400 13.700 17.700 9.500 24 9.500z" />
    <path style={{ fill: "var(--google-blue, #4285F4)" }} d="M47 24.500c0-1.600-.2-3.100-.4-4.500H24v9h12.900c-.6 3-2.200 5.500-4.700 7.200l7.700 6C44.400 38 47 31.800 47 24.500z" />
    <path style={{ fill: "var(--google-yellow, #FBBC05)" }} d="M10.500 28.600c-.5-1.500-.8-3-.8-4.600s.3-3.100.8-4.600l-7.900-6.200C.9 16.500 0 20.100 0 24s.9 7.500 2.600 10.800l7.900-6.200z" />
    <path style={{ fill: "var(--google-green, #34A853)" }} d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-7.900 6.200C6.500 42.600 14.600 48 24 48z" />
  </svg>
);

export function TradeSignIn({ c, preview, notice }: { c: Copy; preview?: "signin" | "inbox"; notice?: string }) {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<"" | "google" | "email">("");
  const [problem, setProblem] = useState("");
  const started = useRef(false);

  const finish = async (address: string) => {
    setBusy("email"); setProblem("");
    const result = await finishEmailLinkSignIn(address, { signIn: a => signInWithEmailLink(auth, a, window.location.href), forgetSavedEmail: () => saved.set("") });
    setBusy("");
    // The one-time code leaves the address bar; the page then follows the signed-in shop.
    if (result.ok) window.history.replaceState(null, "", window.location.pathname);
    else { console.error("Email link sign-in failed:", result.error); setConfirming(true); setProblem(c("accountSignInError")); }
  };
  useEffect(() => {
    if (preview || started.current || !isSignInWithEmailLink(auth, window.location.href)) return;
    started.current = true;
    const known = saved.get();
    if (known) void finish(known); else setConfirming(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const google = async () => {
    if (preview || busy) return;
    setBusy("google"); setProblem("");
    try { await signInWithPopup(auth, googleProvider || new GoogleAuthProvider()); }
    catch (err: any) {
      // Closing Google's window is the shop's own choice, not a problem.
      if (!["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(err?.code)) { console.error(err); setProblem(c("accountGoogleError")); }
    } finally { setBusy(""); }
  };
  const send = async (address: string) => {
    if (preview || busy || !address.trim()) return;
    setBusy("email"); setProblem("");
    try {
      await sendSignInLinkToEmail(auth, address.trim(), { url: window.location.origin + window.location.pathname, handleCodeInApp: true });
      saved.set(address.trim());
      setSentTo(address.trim());
    } catch (err) { console.error(err); setProblem(c("accountMagicLinkError")); }
    finally { setBusy(""); }
  };

  const inbox = preview === "inbox" ? "shop@example.com" : sentTo;
  const box = (label: string) => (
    <LabelsAbove.Provider value={true}>
      <Field id="trade-email" label={label} type="email" value={email} onChange={setEmail} autoComplete="email" inputMode="email" required maxLength={FIELD_MAX.email} inputProps={{ name: "email" }} />
    </LabelsAbove.Provider>
  );
  return (
    <div className="tr-card"><div {...regionProps("tradeSignIn")} className="tr-box">
      {confirming ? (
        <form onSubmit={e => { e.preventDefault(); void finish(email); }}>
          <h1 className="tr-h1">{c("tradeConfirmTitle")}</h1>
          <p className="tr-muted tr-lead">{c("tradeConfirmText")}</p>
          {box(c("tradeEmail"))}
          <ActionButton type="submit" busy={busy === "email"} disabled={!email.trim()}>{c("tradeConfirmButton")}</ActionButton>
          <Problem>{problem}</Problem>
        </form>
      ) : inbox ? (
        <div role="status">
          <h1 className="tr-h1">{c("tradeInboxTitle")}</h1>
          <p className="tr-lead" style={{ overflowWrap: "anywhere" }}>{c("tradeInboxText", { email: inbox })}</p>
          <ActionButton line busy={busy === "email"} onClick={() => send(inbox)}>{c("tradeInboxAgain")}</ActionButton>
          <button type="button" className="tr-link" style={{ marginTop: 10 }} onClick={() => setSentTo("")}>{c("tradeInboxOther")}</button>
          <Problem>{problem}</Problem>
        </div>
      ) : (
        <>
          <h1 className="tr-h1">{c("tradeTitle")}</h1>
          <p className="tr-muted tr-lead">{c("tradeIntro")}</p>
          <ActionButton busy={busy === "google"} onClick={google}><GoogleMark />{c("tradeGoogle")}</ActionButton>
          <div className="tr-or">{c("tradeOr")}</div>
          <form onSubmit={e => { e.preventDefault(); void send(email); }}>
            {box(c("tradeEmail"))}
            <ActionButton type="submit" line busy={busy === "email"}>{c("tradeEmailSend")}</ActionButton>
          </form>
          <p className="tr-muted tr-small" style={{ margin: "14px 0 0", textAlign: "center" }}>{c("tradeNoPassword")}</p>
          <Problem>{problem || notice}</Problem>
        </>
      )}
    </div></div>
  );
}
