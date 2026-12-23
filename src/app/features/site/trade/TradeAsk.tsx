// Asking for access, and the page a shop sees while it waits (or when its account is closed).
import { useState } from "react";
import { Link } from "react-router";
import { Field, LabelsAbove } from "../CheckoutFields";
import { guessCountryName } from "../countryPicker";
import { regionProps } from "../storefrontRegions";
import { tradeApi, TradeApiError } from "./tradeApi";
import { addressProblems, EMPTY_ADDRESS, errorKey, type TradeAccount } from "./tradePage";
import { ActionButton, AddressFields, Problem, type Copy } from "./TradeParts";

export function TradeAsk({ c, design, email, name, preview, onSent, onSignOut }: {
  c: Copy; design: any; email: string; name: string; preview: boolean; onSent: (account: TradeAccount) => void; onSignOut: () => void;
}) {
  const [form, setForm] = useState({ shop: "", contact: name, website: "", taxNumber: "" });
  const [address, setAddress] = useState(() => ({ ...EMPTY_ADDRESS, country: guessCountryName() || "Canada" }));
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const set = (field: keyof typeof form) => (v: string) => setForm(f => ({ ...f, [field]: v }));
  const missing = { shop: !form.shop.trim(), contact: !form.contact.trim() };
  const wrong = addressProblems(address);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setChecked(true); setProblem("");
    const first = missing.shop ? "shop" : missing.contact ? "contact" : wrong[0];
    if (first) { document.getElementById(`trade-${first}`)?.focus(); return; }
    if (preview || busy) return;
    setBusy(true);
    try { onSent(await tradeApi.apply({ ...form, address })); }
    catch (err) { setProblem(c(errorKey(err instanceof TradeApiError ? err.code : ""))); }
    finally { setBusy(false); }
  };
  return (
    <div className="tr-card"><form {...regionProps("tradeAsk")} className="tr-box" noValidate onSubmit={send}>
      <h1 className="tr-h1">{c("tradeAskTitle")}</h1>
      <p className="tr-muted" style={{ margin: "12px 0 4px", overflowWrap: "anywhere" }}>{c("tradeSignedInAs", { email })}</p>
      <button type="button" className="tr-link" onClick={onSignOut}>{c("tradeSignOut")}</button>
      <div className="tr-fields" style={{ marginTop: 14 }}>
        <LabelsAbove.Provider value={true}>
          <Field id="trade-shop" label={c("tradeShopName")} maxLength={120} value={form.shop} onChange={set("shop")} autoComplete="organization" required error={checked && missing.shop ? c("tradeError_shop") : undefined} />
          <Field id="trade-contact" label={c("tradeContact")} maxLength={120} value={form.contact} onChange={set("contact")} autoComplete="name" required error={checked && missing.contact ? c("tradeError_contact") : undefined} />
          <AddressFields c={c} design={design} value={address} onChange={setAddress} problems={checked ? wrong : []} />
          <Field id="trade-website" label={c("tradeWebsite")} maxLength={200} value={form.website} onChange={set("website")} autoComplete="url" />
          <Field id="trade-tax" label={c("tradeTax")} placeholder={c("tradeTaxHint")} maxLength={60} value={form.taxNumber} onChange={set("taxNumber")} />
        </LabelsAbove.Provider>
      </div>
      <ActionButton type="submit" busy={busy}>{c("tradeSend")}</ActionButton>
      <Problem>{problem}</Problem>
    </form></div>
  );
}

export function TradeWait({ c, account, shopEmail, onSignOut }: { c: Copy; account: TradeAccount; shopEmail: string; onSignOut: () => void }) {
  const waiting = account.state === "asked";
  const shop = account.shop || account.email;
  return (
    <div className="tr-card"><div {...regionProps("tradeWait")} className="tr-box">
      <h1 className="tr-h1">{c(waiting ? "tradeWaitTitle" : "tradeClosedTitle")}</h1>
      <p style={{ margin: "16px 0 0", fontSize: 17 }}>{c(waiting ? "tradeWaitText" : "tradeClosedText", { shop })}</p>
      {waiting && <p className="tr-muted" style={{ margin: "10px 0 0", overflowWrap: "anywhere" }}>{c("tradeWaitNote", { email: account.email })}</p>}
      {waiting ? <Link to="/?catalog=true" className="tr-btn tr-btn-line" style={{ marginTop: 26 }}>{c("tradeWaitButton")}</Link>
        : <a href={`mailto:${shopEmail}`} className="tr-btn tr-btn-line" style={{ marginTop: 26 }}>{c("tradeClosedButton")}</a>}
      <button type="button" className="tr-link" style={{ marginTop: 10 }} onClick={onSignOut}>{c("tradeSignOut")}</button>
    </div></div>
  );
}
