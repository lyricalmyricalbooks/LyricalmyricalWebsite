// (31 December 2026; first built for the Colophon designer.) Checkout reads differently before paying (the form, or something wrong with it) and after (by how the payment stands).
// This picks which of those pages is being designed. Only the preview changes: real shoppers get the page their own order calls for.
import { COPY_SCHEMA } from "../../features/site/storeCopySchema";
import type { AfterPaying } from "../../features/site/previewSampleCart";

type Choice = [string, string];
const PAID: Choice[] = [["paid", "Complete"], ["processing", "Still processing"], ["later", "To be made later"]];
const PAID_RARE: Choice[] = [["checking", "Being checked"], ["slow", "Complete, receipt late"], ["unsure", "Not confirmed yet"], ["again", "Made earlier already"]];
const FORM: Choice[] = [["", "The usual form"], ["missing", "Boxes left empty"], ["coCardPaymentError", "Card didn’t go through"], ["empty", "An empty bag"]];
const FORM_RARE: Choice[] = [["coPaypalCaptureError", "PayPal didn’t go through"], ["coPaymentCanceled", "Came back without paying"], ["coDiscountExpired", "Discount code refused"], ["coServerRefused", "Something sold out"], ["coTotalChanged", "The total changed"]];

/** Any other message, opened from its own words, by its name there. */
const named = (id: string) => COPY_SCHEMA.flatMap(g => g.fields).find(f => f.key === id)?.label || id;

export function StudioCheckoutSide({ after, trouble, onChange }: { after: AfterPaying | null; trouble: string | null; onChange: (after: AfterPaying | null, trouble: string | null) => void }) {
  const value = after || trouble || "", usual = after ? PAID : FORM, rare = after ? PAID_RARE : FORM_RARE;
  const other = [...usual, ...rare].some(([id]) => id === value) ? null : value;
  const options = (list: Choice[]) => list.map(([id, name]) => <option key={id} value={id}>{name}</option>);
  return <div className="studio-checkout-side">
    <div className="studio-segments" role="group" aria-label="Which side of paying">
      <button type="button" aria-pressed={!after} onClick={() => onChange(null, trouble)}>Before paying</button>
      <button type="button" aria-pressed={!!after} onClick={() => onChange(after || "paid", null)}>After paying</button>
    </div>
    <label>
      <span>{after ? "The payment is" : "Shoppers see"}</span>
      <select value={value} onChange={e => (after ? onChange(e.target.value as AfterPaying, null) : onChange(null, e.target.value || null))}>
        {options(usual)}
        <optgroup label="Less often">{options(rare)}{other && <option value={other}>{named(other)}</option>}</optgroup>
      </select>
    </label>
  </div>;
}
