// Where a visit came from, as the short name stored in sessionStorage `referral_source` (App.tsx) and joined with
// orders and traffic in Overview. Also used for visits forwarded from the old GitHub Pages address, which arrive
// without a referrer of their own (features/site/movedState.ts). The list of sites is in shared/visitSources.ts.
import { isErrand, sourceOfHost } from "../../shared/visitSources";

export const REFERRAL_KEY = "referral_source";

/** null for the shop's own pages, and for the payment or sign-in page a shopper is only coming back from. */
export function referralSourceOf(referrer: string, currentHost: string): string | null {
  try {
    const host = new URL(referrer).hostname.toLowerCase(), here = currentHost.toLowerCase();
    if (!host || host === here || host.endsWith(`.${here}`) || isErrand(host)) return null;
    return sourceOfHost(host);
  } catch {
    return null;
  }
}
