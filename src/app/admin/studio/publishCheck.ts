// Before publishing (from Colophon's designer, 31 December 2026): what the changes make worse for shoppers, on the pages they
// touch, on a computer and a phone. Only what is new since the live website is said, so an old choice is never brought up
// again at every publish. Studio Health still lists everything (healthAudit.ts). Pure; the pages are drawn by pageCamera.ts.
import { auditDocument, type HealthFinding, type HealthOptions } from "./healthAudit";
import { toSiteFinding, type SiteFinding } from "./siteHealth";

export type CheckedOn = "computer" | "phone";
export type NewProblem = { page: { id: string; label: string }; on: CheckedOn[]; finding: SiteFinding; text: string };

/** The checks worth a pause before publishing: hard to read, slow, broken, wider than the phone. By the start of their id. */
const WORTH_SAYING = ["contrast", "heavy", "weight", "dom", "nowhere", "broken", "fontfail", "wide"];
const kindOf = (f: { id: string }) => f.id.split(":")[0];

/** Runs in the hidden page. */
export function publishFindings(doc: Document, win: Window, opts: HealthOptions): SiteFinding[] {
  const found: HealthFinding[] = auditDocument(doc, win, { ...opts, perKind: 60 });
  const over = doc.documentElement.scrollWidth - win.innerWidth;
  if (over > 4) found.push({ id: "wide:", category: "performance", severity: "issue", owner: null, count: 1, title: "The page is wider than the screen", detail: "" });
  return found.filter(f => WORTH_SAYING.includes(kindOf(f)) && (f.severity === "issue" || kindOf(f) === "weight")).map(toSiteFinding);
}

const quoted = (f: SiteFinding) => /“[^”]+”/.exec(f.title)?.[0];
function says(f: SiteFinding, where: string): string {
  const words = quoted(f);
  switch (kindOf(f)) {
    case "contrast": return `${words || "Some words"} is hard to read on ${where}.`;
    case "heavy": return `A picture on ${where} is very large, so the page opens slowly.`;
    case "weight": return `The pictures on ${where} add up to a lot, so it opens slowly on a phone.`;
    case "dom": return `${where} is very long, so it opens slowly on a phone.`;
    case "nowhere": return `The link ${words || ""} on ${where} goes nowhere.`.replace("  ", " ");
    case "broken": return `A link on ${where} leads to a page that isn’t there.`;
    case "fontfail": return `A font on ${where} didn’t load.`;
    default: return `${where} is wider than the screen, so shoppers have to scroll sideways.`;
  }
}

export type PageCheck = { page: { id: string; label: string }; on: CheckedOn; draft: SiteFinding[]; live: SiteFinding[] };
/** What the draft has that the live website doesn't, each said once however many pages or screens it is on. */
export function newProblems(checks: PageCheck[]): NewProblem[] {
  const out = new Map<string, NewProblem>();
  for (const { page, on, draft, live } of checks) {
    const had = new Set(live.map(f => f.id));
    for (const finding of draft) {
      if (had.has(finding.id)) continue;
      // One part in hard-to-read colours is one thing to fix, whatever its words.
      const key = kindOf(finding) === "contrast" && finding.owner ? `contrast|${finding.owner.key}` : finding.id, known = out.get(key);
      if (known) { if (!known.on.includes(on)) known.on.push(on); continue; }
      out.set(key, { page, on: [on], finding, text: "" });
    }
  }
  const order = (p: NewProblem) => WORTH_SAYING.indexOf(kindOf(p.finding));
  return [...out.values()].sort((a, b) => order(a) - order(b))
    .map(p => { const text = says(p.finding, `your ${p.page.label}${p.on.length === 1 && p.on[0] === "phone" ? " on a phone" : ""}`); return { ...p, text: text[0].toUpperCase() + text.slice(1) }; });
}

/** The pages to look at, most telling first: the ones whose parts changed, and the three every shopper sees when the look of the whole website did. */
export function pagesToCheck<T extends { id: string }>(templates: T[], changed: (t: T) => boolean, everywhere: boolean, most = 5): T[] {
  const main = ["heroPage", "storefront", "productPage"], rank = (t: T) => (main.indexOf(t.id) + 1 || 9);
  return templates.filter(t => changed(t) || (everywhere && main.includes(t.id))).sort((a, b) => Number(changed(b)) - Number(changed(a)) || rank(a) - rank(b)).slice(0, most);
}
