import type { EarlyIn } from "../../earlyAccess";
import { getCopy } from "../../storeCopy";
import { regionProps } from "../../storefrontRegions";

export type EarlyState = "open" | "done" | "gone";
/** What Studio's preview shows on a Coming soon book, so the box can be seen and its words changed. */
export const SAMPLE_READER: EarlyIn = { pass: "", name: "Maya", max: 2, bought: 0 };

/** "You can buy it first, Maya", above Add to bag (Studio › Style › Book page › showPdpEarlyAccess). `look`: the page's resolved design. */
export default function EarlyAccessBox({ design, look, early, state }: { design: any; look: any; early: EarlyIn; state: EarlyState }) {
  const heading = getCopy(design, state === "done" ? "pdpEarlyDoneHeading" : state === "gone" ? "pdpEarlyGoneHeading" : early.name ? "pdpEarlyHeadingNamed" : "pdpEarlyHeading", { name: early.name });
  const limit = !early.max ? "" : getCopy(design, early.max === 1 ? "pdpEarlyLimitOne" : "pdpEarlyLimit", { count: String(early.max) });
  const line = state === "open" ? `${getCopy(design, "pdpEarlyLine")} ${limit}`.trim() : getCopy(design, state === "done" ? "pdpEarlyDone" : "pdpEarlyGone");
  if (!`${heading}${line}`.trim()) return null;
  return (
    <div {...regionProps("productEarlyAccess")} role="status" className="fm-pdp-early mb-4 w-full text-left"
      style={{ background: look?.pdpEarlyBg || "transparent", color: look?.pdpEarlyText || "inherit", border: "1.5px solid currentColor", borderRadius: "var(--rp-card-radius, 0px)", padding: "18px 22px" }}>
      {heading.trim() && <p style={{ margin: 0, fontFamily: "var(--heading-font, inherit)", fontSize: "clamp(20px, 2vw, 24px)", fontWeight: 700, lineHeight: 1.25, overflowWrap: "anywhere" }}>{heading}</p>}
      {line && <p style={{ margin: "6px 0 0", fontSize: 15, lineHeight: 1.5 }}>{line}</p>}
    </div>
  );
}
