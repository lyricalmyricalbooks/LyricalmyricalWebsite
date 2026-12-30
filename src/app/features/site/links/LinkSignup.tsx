// Email sign-up on the link page: the shop's own newsletter list, with the same confirmation email as the website's box
// (newsletterSignup.ts). Words: Text & labels › Link page, unless the owner wrote their own on the card.
import { useId, useState, type FormEvent } from "react";
import { isEmailAddress, subscribeNewsletter } from "../newsletterSignup";
import { getCopy } from "../storeCopy";

/** An address typed into the ready-drawn page before the app took over is kept. */
const typedEarly = () => (typeof document === "undefined" ? "" : document.querySelector<HTMLInputElement>(".fm-lp-join input")?.value || "");

export function LinkSignup({ design, title, note, onJoin }: { design: any; title: string; note: string; onJoin?: () => void }) {
  const [email, setEmail] = useState(typedEarly);
  const [state, setState] = useState<"idle" | "busy" | "done" | "invalid" | "error">("idle");
  const id = useId();
  const c = (key: string) => getCopy(design, key);
  const bad = state === "invalid" || state === "error", words = note || c("linkPageSignupText");
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!isEmailAddress(email)) { setState("invalid"); return; }
    setState("busy");
    try { await subscribeNewsletter(email, "link-page"); setState("done"); onJoin?.(); }
    catch (err) { setState(err instanceof Error && err.message === "invalid-email" ? "invalid" : "error"); }
  };
  return (
    <section className="fm-lp-join">
      <h2>{title || c("linkPageSignupHeading")}</h2>
      {state === "done" ? <p role="status">{c("linkPageSignupDone")}</p> : (
        <>
          {words && <p>{words}</p>}
          {/* "dialog": before the page comes alive the browser itself sends nothing, so no email ends up in the address. */}
          <form method="dialog" noValidate onSubmit={send}>
            <input type="email" required autoComplete="email" inputMode="email" value={email} aria-label={c("linkPageSignupPlaceholder")} placeholder={c("linkPageSignupPlaceholder")}
              aria-invalid={bad || undefined} aria-describedby={bad ? id : undefined} onChange={e => { setEmail(e.target.value); if (bad) setState("idle"); }} />
            <button type="submit" disabled={state === "busy"}>{c(state === "busy" ? "linkPageSignupSending" : "linkPageSignupButton")}</button>
          </form>
          {bad && <p id={id} role="alert">{c(state === "invalid" ? "linkPageSignupInvalid" : "linkPageSignupError")}</p>}
        </>
      )}
    </section>
  );
}
