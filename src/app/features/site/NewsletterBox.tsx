import { useState } from "react";
import { m } from "motion/react";
import { Send } from "lucide-react";
import { accessibleText } from "./colorSchemes";
import { footerSignupLarge } from "./footerStyle";
import { isEmailAddress, subscribeNewsletter } from "./newsletterSignup";
import { regionProps } from "./storefrontRegions";
import { getCopy } from "./storeCopy";

// The newsletter sign-up: a band of its own under the shop page, or inside the footer when its layout has a place for it
// (footerSignup in footerStyle.ts). Words in Text & labels › Newsletter; hidden by Style › Hide newsletter.
/** `inFooter`: inside the footer. `footerLook`: the footer's own sign-up (footerStyle.ts, footerShapes.ts) draws the button, so it takes no colours here. */
export function NewsletterBox({ design, inFooter = false, footerLook = false }: { design?: any; inFooter?: boolean; footerLook?: boolean }) {
  const signupFirst = footerLook && footerSignupLarge(design);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");

  const buttonBg = design?.buttonColor || design?.primaryColor || "#ffffff";
  const buttonText = accessibleText(design?.buttonTextColor || "#100f0d", buttonBg);
  const buttonRadius = Math.max(0, Math.min(999, design?.buttonRadius ?? 999));
  const buttonStyle = design?.buttonStyle || "solid";
  const buttonUppercase = design?.buttonUppercase ?? true;
  const buttonShadow = design?.buttonShadow ?? true;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEmailAddress(email)) { setStatus("error"); return; }
    setStatus("loading");
    try {
      await subscribeNewsletter(email, "website-footer");
      setStatus("success");
      setEmail("");
    } catch {
      setStatus("error");
    }
  };

  return (
    <div {...regionProps("newsletterPanel")} data-studio-target="style:catalogElements|copy:Newsletter" data-studio-label="Newsletter box" className={inFooter ? "fm-footer-signup space-y-5 text-left" : "py-16 border-t border-white/10 text-center space-y-6"}>
      <div className="space-y-2">
        <h3 {...regionProps("newsletterHeading")} className="text-lg font-bold tracking-tight">{getCopy(design, "newsletterHeading")}</h3>
        <p {...regionProps("newsletterText")} className={`text-white/40 text-xs tracking-widest max-w-sm ${inFooter ? "" : "mx-auto"}`} data-empty={inFooter && !String(getCopy(design, "newsletterText") ?? "").trim() ? "" : undefined}>
          {getCopy(design, "newsletterText")}
        </p>
      </div>
      {status === "success" ? (
        <m.p {...regionProps("newsletterStatus")}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-[10px] tracking-[0.4em] text-white/60 uppercase"
        >
          {getCopy(design, "newsletterSuccess")}
        </m.p>
      ) : (
        <form {...regionProps("newsletterForm")} onSubmit={handleSubmit} className={`flex gap-2 max-w-sm ${inFooter ? "" : "mx-auto"}`}>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={getCopy(design, "newsletterPlaceholder")}
            required
            aria-label={inFooter ? String(getCopy(design, "newsletterPlaceholder") ?? "") || undefined : undefined}
            style={inFooter ? { borderRadius: buttonRadius } : undefined}
            className={`${inFooter ? "min-w-0 " : "rounded-full "}flex-1 bg-white/5 border border-white/10 px-5 py-3 text-xs text-white placeholder-white/30 outline-none focus:border-white/30 transition-all`}
          />
          <button {...regionProps("newsletterButton")}
            type="submit"
            disabled={status === "loading"}
            className={`fm-newsletter-btn px-5 py-3 ${signupFirst ? "" : "text-[10px]"} font-bold tracking-widest transition-all disabled:opacity-50 flex items-center gap-2 ${inFooter ? "shrink-0 whitespace-nowrap " : ""}hover:scale-[1.02] ${
              buttonShadow ? "shadow-xl" : ""
            } ${buttonUppercase ? "uppercase" : ""}`}
            style={footerLook ? undefined : {
              backgroundColor: buttonStyle === "solid" ? buttonBg : "transparent",
              color: buttonStyle === "solid" ? buttonText : buttonBg,
              border: buttonStyle !== "solid" ? `1px solid ${buttonBg}` : "none",
              borderRadius: buttonRadius,
            }}
          >
            <Send size={12} />
            {getCopy(design, status === "loading" ? "newsletterLoading" : "newsletterButton")}
          </button>
        </form>
      )}
      {status === "error" && (
        <p {...regionProps("newsletterStatus")} className="text-red-400 text-[10px] tracking-widest">{getCopy(design, "newsletterError")}</p>
      )}
    </div>
  );
}
