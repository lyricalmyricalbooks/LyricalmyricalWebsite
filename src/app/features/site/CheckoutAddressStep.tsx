// Checkout's first steps: contact (email, name, phone, Google sign-in) and the ship-to address (or, for an
// e-book-only bag, the shopper's location). Display only: Checkout.tsx owns the details and checks them.
import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { accountsEnabled } from "./customerAccounts";
import { CountryField } from "./CountryField";
import { GoogleMark } from "./GoogleMark";
import { applySuggestion, type AddressSuggestion } from "./addressSuggest";
import { emailSuggestion, tidyPostal } from "./checkoutHelp";
import { detailInputId, postalCodeOptional, type DetailField } from "./checkoutDetails";
import { FIELD_MAX } from "./fieldLimits";
import { regionsFor } from "./postalRegion";
import { AddressField, Field, RegionField, SectionHead } from "./CheckoutFields";

type Copy = (key: string, vars?: Record<string, string | number>) => string;
export type CheckoutCustomer = {
  name: string; email: string; phone: string;
  address: { street: string; unit: string; city: string; state: string; zip: string; country: string };
  billingAddress: { state: string; country: string };
};

export function CheckoutAddressStep({ c, mark, checkoutDesign, currentUser, handleGoogleLogin, customer, setCustomer, fieldErrors, checkField, labelsAbove, pinnedCountryCodes, showShipTo, digitalOnly }: {
  c: Copy; mark: (key: string) => string | null; checkoutDesign: any; currentUser: any; handleGoogleLogin: () => void;
  customer: CheckoutCustomer; setCustomer: React.Dispatch<React.SetStateAction<CheckoutCustomer>>;
  fieldErrors: Partial<Record<DetailField, string>>;
  /** Says what is wrong with a filled-in box as the shopper leaves it, not only at Pay. */
  checkField: (field: DetailField) => void; labelsAbove: boolean; pinnedCountryCodes: string[]; showShipTo: boolean; digitalOnly: boolean;
}) {
  // The optional phone box starts as a link; a saved value opens it by itself.
  const [phoneOpen, setPhoneOpen] = useState(false);
  const showPhone = phoneOpen || Boolean(customer.phone);
  const unitOn = !checkoutDesign.hideCheckoutAddressUnit;
  const offerGoogle = !currentUser && accountsEnabled(checkoutDesign);
  const canada = customer.address.country === "Canada";
  type Address = CheckoutCustomer["address"];
  // Always from the latest address: a browser filling every box at once must not have one box undo another.
  const setAddress = (change: Partial<Address> | ((address: Address) => Partial<Address>)) =>
    setCustomer(prev => ({ ...prev, address: { ...prev.address, ...(typeof change === "function" ? change(prev.address) : change) } }));
  // A picked suggestion fills every box it knows; the shopper lands on the first one it left empty (often the postal code).
  const [picked, setPicked] = useState(0);
  const pickAddress = (sug: AddressSuggestion) => { setAddress(a => applySuggestion(a, sug, { unitField: unitOn })); setPicked(n => n + 1); };
  const missing = useRef<DetailField | undefined>(undefined);
  missing.current = !customer.address.city.trim() ? "city"
    : regionsFor(customer.address.country) && !customer.address.state.trim() ? "state"
    : !postalCodeOptional(customer.address.country) && !customer.address.zip.trim() ? "zip" : undefined;
  useEffect(() => { if (picked && missing.current) document.getElementById(detailInputId(missing.current))?.focus(); }, [picked]);
  const phoneLink = !showPhone && (
    <button type="button" onClick={() => setPhoneOpen(true)} data-studio-target="copy:Checkout" data-studio-label="Add a phone number link" className="fm-co-link">{c("coPhoneAdd")}</button>
  );
  const phoneField = showPhone && (
    <Field label={c("coPhone")} maxLength={FIELD_MAX.phone} type="tel" value={customer.phone} onChange={v => setCustomer(prev => ({ ...prev, phone: v }))} autoComplete="tel" inputMode="tel" inputProps={{ autoFocus: phoneOpen }} />
  );
  // Offered once the shopper has left the box, never while they are still typing the address.
  const [emailLeft, setEmailLeft] = useState(false);
  const meant = emailLeft ? emailSuggestion(customer.email) : "";
  const withAddress = showShipTo && !digitalOnly;
  return (
    <>
      <section className="fm-co-section">
        <SectionHead marker={mark("contact")} title={c("coContact")} />
        {currentUser ? (
          <div className="fm-co-box flex items-center justify-between gap-4">
            <div>
              <p className="fm-co-mono">{c("coSignedIn")}</p>
              <p className="fm-co-note">{currentUser.email}</p>
            </div>
            <CheckCircle2 size={20} style={{ color: "var(--success)" }} />
          </div>
        ) : offerGoogle && (
          <>
            <button type="button" onClick={handleGoogleLogin} className="fm-co-btn-outline w-full"><GoogleMark />{c("coGoogle")}</button>
            <div className="fm-co-or" data-studio-target="copy:Checkout" data-studio-label="Word between Google and email">{c("coOr")}</div>
          </>
        )}
        <div className="fm-co-row fm-co-row-phone-stack">
          <div className="min-w-0">
            <Field label={c("coEmail")} maxLength={FIELD_MAX.email} type="email" value={customer.email} onChange={v => { setEmailLeft(false); setCustomer(prev => ({ ...prev, email: v })); }} onBlur={() => { setEmailLeft(true); checkField("email"); }} autoComplete="email" inputMode="email" required id={detailInputId("email")} error={fieldErrors.email} />
            <div role="status">
              {meant && c("coEmailMeant") && <button type="button" onClick={() => setCustomer(prev => ({ ...prev, email: meant }))} data-studio-target="copy:Checkout" data-studio-label="Mistyped email suggestion" className="fm-co-link fm-co-meant">{c("coEmailMeant", { email: meant })}</button>}
            </div>
          </div>
          <Field label={c("coName")} maxLength={FIELD_MAX.name} value={customer.name} onChange={v => setCustomer(prev => ({ ...prev, name: v }))} autoComplete="name" required id={detailInputId("name")} error={fieldErrors.name} />
        </div>
        {c("coEmailNote") && <p className="fm-co-note">{c("coEmailNote")}</p>}
        {!withAddress && (phoneField || <div className="fm-co-links">{phoneLink}</div>)}
      </section>

      {showShipTo && (
      <section className="fm-co-section">
        <SectionHead marker={mark("shipTo")} title={c(digitalOnly ? "coYourLocation" : "coShipTo")} />
        <CountryField label={c("coCountry")} id={detailInputId("country")} error={fieldErrors.country} stacked={labelsAbove}
          pinnedCodes={pinnedCountryCodes} showFlags={!checkoutDesign.hideCountryFlags}
          words={{ search: c("coCountrySearch"), popular: c("coCountryPopular"), all: c("coCountryAll"), none: (q: string) => c("coCountryNone", { query: q }) }}
          value={customer.address.country} onChange={v => setAddress(a => ({ country: v, state: v === a.country ? a.state : "" }))} />
        {!digitalOnly && (checkoutDesign.hideAddressSuggestions
          ? <Field label={c("coAddress")} maxLength={FIELD_MAX.street} value={customer.address.street} onChange={v => setAddress({ street: v })} autoComplete="address-line1" required id={detailInputId("street")} error={fieldErrors.street} />
          : <AddressField label={c("coAddress")} maxLength={FIELD_MAX.street} value={customer.address.street} country={customer.address.country} state={customer.address.state} id={detailInputId("street")} error={fieldErrors.street}
              listLabel={c("coAddressSuggestions")} attribution={c("coAddressAttribution")} googleAttribution={c("coAddressAttributionGoogle")} enterHint={c("coAddressEnter")}
              onChange={v => setAddress({ street: v })}
              onPick={pickAddress} />)}
        {withAddress && unitOn && <div data-studio-target="copy:Checkout|style:checkout" data-studio-label="Apartment or unit"><Field label={c("coAddressUnit")} maxLength={FIELD_MAX.unit} value={customer.address.unit} onChange={v => setAddress({ unit: v })} autoComplete="address-line2" /></div>}
        <div className={digitalOnly ? "" : "fm-co-row fm-co-row-place"}>
          {!digitalOnly && <Field label={c("coCity")} maxLength={FIELD_MAX.city} value={customer.address.city} onChange={v => setAddress({ city: v })} autoComplete="address-level2" required id={detailInputId("city")} error={fieldErrors.city} />}
          {regionsFor(customer.address.country)
            ? <RegionField id={detailInputId("state")} error={fieldErrors.state} label={c(canada ? "coProvince" : "coState")} choose={c("coStateChoose")} regions={regionsFor(customer.address.country)!} value={customer.address.state} onChange={v => setAddress({ state: v })} />
            : <Field label={c("coState")} maxLength={FIELD_MAX.state} value={customer.address.state} onChange={v => setAddress({ state: v })} autoComplete="address-level1" id={detailInputId("state")} error={fieldErrors.state} />}
          {!digitalOnly && <Field label={c(canada ? "coPostal" : "coZip")} maxLength={FIELD_MAX.zip} value={customer.address.zip} onChange={v => setAddress(a => ({ zip: tidyPostal(a.country, v) }))} onBlur={() => checkField("zip")} inputProps={{ autoCapitalize: "characters", spellCheck: false }} autoComplete="postal-code" required={!postalCodeOptional(customer.address.country)} id={detailInputId("zip")} error={fieldErrors.zip} />}
        </div>
        {withAddress && (phoneField || <div className="fm-co-links">{phoneLink}</div>)}
      </section>
      )}
    </>
  );
}
