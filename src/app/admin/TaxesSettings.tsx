import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { COUNTRIES } from "../features/site/shippingZones";
import { regionsFor } from "../features/site/postalRegion";
import { taxCollectionOn, uncoveredTaxRegions } from "../features/site/taxRate";
import {
  DestructiveButton, EmptyState, PrimaryButton, SaveBar, SecondaryButton, SectionCard, SelectField, StatusBadge, TextField, Toggle, useConfirm,
} from "./riso/components";
import { cleanTaxRate, taxRateProblem, type TaxRate } from "./taxRatesEdit";
import { useSettingsDirty } from "./settingsDirty";
import { SettingsAnchor, jumpTo } from "./settingsLayout";

// Settings › Taxes. Edits settings.taxes.rates in place (same shape the server matches on);
// nothing is live until Save. settings.taxes.collect === false switches all tax off (server + checkout).
export function TaxesSettings({ settings, setSettings, originalSettings, hasChanges, saveSection, savingSection }: any) {
  const [ask, confirmNode] = useConfirm();
  const [country, setCountry] = useState("Canada");
  const [region, setRegion] = useState("");
  const [rate, setRate] = useState("");
  const [tried, setTried] = useState(false);
  const rates: TaxRate[] = settings.taxes?.rates || [];
  const savedRates: TaxRate[] = originalSettings?.taxes?.rates || [];
  const collecting = taxCollectionOn(settings);
  const dirty = hasChanges("taxes");
  useSettingsDirty("taxes", dirty);

  const regionChoices = regionsFor(country);
  const problem = taxRateProblem({ country, region, rate }, rates);
  const gaps = useMemo(() => (collecting && rates.length ? uncoveredTaxRegions(rates) : []), [collecting, rates]);
  // Off keeps every rate saved, so switching back on restores them.
  const setCollecting = (on: boolean) => setSettings({ ...settings, taxes: { ...(settings.taxes || {}), rates, collect: on } });
  const setRates = (next: TaxRate[]) => setSettings({ ...settings, taxes: { ...(settings.taxes || {}), rates: next } });
  const savedKey = (r: TaxRate) => `${r.country}|${r.region}|${r.rate}`.toLowerCase();
  const saved = new Set(savedRates.map(savedKey));

  const add = () => {
    setTried(true);
    if (problem) return;
    setRates([...rates, cleanTaxRate({ country, region, rate })]);
    setRegion(""); setRate(""); setTried(false);
  };
  const remove = async (index: number) => {
    const r = rates[index];
    if (!(await ask({ title: "Remove this tax rate?", message: `${r.country}${r.region ? ` · ${r.region}` : " (whole country)"} at ${r.rate}% will stop applying once you save.`, confirmLabel: "Remove rate" }))) return;
    setRates(rates.filter((_, i) => i !== index));
  };

  return (
    <div className="rp-stack">
      <section className="tx-switch" data-tint={collecting ? "mint" : "apricot"} aria-label="Tax collection">
        <div>
          <h2>{collecting ? "Collecting tax" : "Tax switched off"}</h2>
          <p>{collecting ? `Added at checkout wherever a rate applies. ${rates.length} ${rates.length === 1 ? "rate" : "rates"} set.` : "No order pays tax. Your rates stay saved."}</p>
        </div>
        <Toggle label="Collect sales tax at checkout" checked={collecting} onChange={setCollecting} />
      </section>

      <SectionCard title="Tax rates" description={collecting ? "Province beats country. Gift cards never taxed." : "Paused while collection is off."}>
        {rates.length === 0
          ? <EmptyState icon="%" title="No tax rates yet" description="No rate, no tax." />
          : (
            <ul className="tx-rates" aria-label="Tax rates">
              {rates.map((r, index) => (
                <li key={index} data-paused={!collecting || undefined}>
                  <b>{r.rate}%</b>
                  <span className="tx-place">{r.region || r.country}<small>{r.region ? r.country : "Whole country"}</small></span>
                  {!saved.has(savedKey(r)) && <StatusBadge tone="warning">Not saved yet</StatusBadge>}
                  <DestructiveButton size="sm" onClick={() => remove(index)} aria-label={`Remove tax rate for ${r.country} ${r.region}`}>Remove</DestructiveButton>
                </li>
              ))}
            </ul>
          )}
      </SectionCard>

      {gaps.length > 0 && (
        <SectionCard title="Places with no tax rate" description="These pay no tax yet.">
          <ul className="tx-gaps">
            {gaps.map((g) => (
              <li key={g.country}>
                <div>
                  <strong>{g.country}</strong>
                  {g.regions.length > 6
                    ? <details><summary>{g.regions.length} places, from {g.regions[0]} to {g.regions[g.regions.length - 1]}</summary>{g.regions.join(", ")}</details>
                    : <p>{g.regions.join(", ")}</p>}
                </div>
                <SecondaryButton size="sm" onClick={() => {
                  setCountry(g.country); setRegion(regionsFor(g.country)?.find(([, n]) => n === g.regions[0])?.[1] || "");
                  // Take the owner to the form with the place filled in, ready for the rate.
                  requestAnimationFrame(() => { jumpTo("tax-add"); document.querySelector<HTMLInputElement>("[data-tax-rate]")?.focus({ preventScroll: true }); });
                }}>Add a rate for {g.regions[0]}</SecondaryButton>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      <SettingsAnchor id="tax-add">
      <SectionCard title="Add a tax rate">
        <div className="rp-field-row">
          <SelectField label="Country" value={country} onChange={(e) => { setCountry(e.target.value); setRegion(""); }}>
            {COUNTRIES.map((c) => <option key={c.code} value={c.name}>{c.name}</option>)}
          </SelectField>
          {regionChoices ? (
            <SelectField label="Province / state" value={region} onChange={(e) => setRegion(e.target.value)}>
              <option value="">Whole country</option>
              {regionChoices.map(([code, name]) => <option key={code} value={name}>{name}</option>)}
            </SelectField>
          ) : (
            <TextField label="Region (optional)" value={region} placeholder="Blank = whole country" onChange={(e) => setRegion(e.target.value)} />
          )}
          <TextField label="Rate (%)" inputMode="decimal" data-tax-rate value={rate} placeholder="13" error={tried && problem ? problem : undefined}
            onChange={(e) => setRate(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }} />
          <PrimaryButton onClick={add}>Add rate</PrimaryButton>
        </div>
        <p className="rp-hint" style={{ margin: "12px 0 0" }}>Applies on save. Not tax advice.</p>
      </SectionCard>
      </SettingsAnchor>

      <SaveBar dirty={dirty} saving={savingSection === "taxes"} message="You have unsaved tax settings."
        onSave={async () => { if (await saveSection("taxes", { taxes: settings.taxes })) toast.success("Tax settings saved"); }}
        onDiscard={() => setSettings({ ...settings, taxes: JSON.parse(JSON.stringify(originalSettings?.taxes ?? { rates: [] })) })} />
      {confirmNode}
    </div>
  );
}
