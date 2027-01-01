import { useState } from 'react';
import { adminApi } from './api';
import type { LocalFulfillmentConfig } from '../features/site/types';
import { quoteLocalFulfillment, validateLocalFulfillment } from '../features/site/localFulfillment';
import { SecondaryButton, DestructiveButton, SectionCard, TextField, TextArea, Toggle, SelectField, SaveBar, useConfirm } from './riso/components';
import { areaPrefixes, newDeliveryZone, newTorontoPickup, pickupArea, postalList, quickPickupOn, useLocalFulfillmentDraft, withQuickPickup, type PickupArea } from './localFulfillmentDraft';
import { useSettingsDirty } from './settingsDirty';
import { friendlyError } from './settingsLayout';
import { Bike, Check, MapPin, Store } from "lucide-react";
import { Glyph } from "./riso/bento";
import { CheckoutSlip, StateTile } from "./riso/drawn";

const money = (n: number) => (n > 0 ? `CA$${n.toFixed(2)}` : "Free");

const ROW = { display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', paddingTop: 8 } as const;
const GRID = { display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', alignItems: 'start' } as const;

export function LocalFulfillmentSettings({ draft }: { draft?: ReturnType<typeof useLocalFulfillmentDraft> } = {}) {
  const localDraft = useLocalFulfillmentDraft(!draft);
  const { config, setConfig, notice, setNotice, busy, setBusy, loaded, saved, setSaved } = draft ?? localDraft;
  const dirty = loaded && !!saved && JSON.stringify(saved) !== JSON.stringify(config);
  useSettingsDirty('local-fulfillment', dirty);
  const [postal, setPostal] = useState('');
  const [askConfirm, confirmNode] = useConfirm();
  // The chosen "Who can choose pickup" mode per location: a custom list of just ['M'] would otherwise read back as Toronto only.
  const [areaModes, setAreaModes] = useState<Record<string, PickupArea>>({});
  async function remove(kind: 'pickupLocations' | 'deliveryZones', id: string, name: string) {
    const what = kind === 'pickupLocations' ? 'pickup location' : 'delivery zone';
    if (!(await askConfirm({ title: `Remove this ${what}?`, message: `${name ? `“${name}”` : `This ${what}`} will be removed when you save. Discard instead of saving to keep it.`, confirmLabel: `Remove ${what}` }))) return;
    setConfig(current => ({ ...current, [kind]: current[kind].filter((item: any) => item.id !== id) }));
  }
  const [subtotal, setSubtotal] = useState('0');
  const errors = validateLocalFulfillment(config);
  function patch(kind: 'pickupLocations' | 'deliveryZones', id: string, change: any) {
    setConfig(current => ({ ...current, [kind]: current[kind].map(record => record.id === id ? { ...record, ...change } : record) }));
  }
  function move(kind: 'pickupLocations' | 'deliveryZones', index: number, offset: number) {
    setConfig(current => { const records = [...current[kind]]; const target = index + offset; if (target < 0 || target >= records.length) return current; [records[index], records[target]] = [records[target], records[index]]; return { ...current, [kind]: records }; });
  }
  const pickupOn = quickPickupOn(config);
  async function save(next: LocalFulfillmentConfig) {
    const problems = validateLocalFulfillment(next);
    if (problems.length) { setNotice(problems.join(' ')); return false; }
    setBusy(true);
    try { await adminApi.updateLocalFulfillment(next); setSaved(next); setNotice('Local fulfillment saved.'); return true; }
    catch (error) { setNotice(friendlyError(error, 'save pickup & local delivery') + ' Your changes are still here.'); return false; }
    finally { setBusy(false); }
  }
  // One click: turn on (creating a Toronto pickup if there isn't one) or off, and save straight away.
  // Applied to the saved settings only, so other unsaved edits on this page are never saved with it.
  async function setQuickPickup(on: boolean) {
    const base = saved ?? config;
    const nextSaved = withQuickPickup(base, on);
    if (!(await save(nextSaved))) return;
    // Keep the owner's other unsaved edits on screen, with the pickup switch applied.
    setConfig(current => (current === base || JSON.stringify(current) === JSON.stringify(base)) ? nextSaved : withQuickPickup(current, on));
  }
  const noticeOk = notice === 'Local fulfillment saved.';
  const quotes = quoteLocalFulfillment(config, { country: 'CA', zip: postal }, subtotal === '' ? NaN : Number(subtotal), [{ quantity: 1 }]);
  return <div className="rp-stack">
    <fieldset disabled={!loaded || busy} style={{ border: 0, padding: 0, margin: 0 }} className="rp-stack">
    <SectionCard title="Pickup & local delivery" description="Pickup and nearby delivery. Off until you switch it on.">
      <div className="dr-switches">
      <Toggle label="Free local pickup for Toronto shoppers" checked={pickupOn} onChange={on => void setQuickPickup(on)} />
      <Toggle label="Pickup and delivery at checkout" checked={config.enabled} onChange={enabled => setConfig({ ...config, enabled })} />
      </div>
      <p className="rp-hint" style={{ margin: "12px 0 0" }}>{pickupOn ? 'Shoppers whose postal code starts with M see it at checkout. The first switch saves by itself.' : 'Switch on the first one to offer free pickup in Toronto. Nothing else to set up.'}</p>
    </SectionCard>

    <SectionCard title="Local pickup" description="Collect in person. Toronto codes start with M." actions={<SecondaryButton onClick={() => setConfig({ ...config, pickupLocations: [...config.pickupLocations, newTorontoPickup()] })}>Add pickup location</SecondaryButton>}>
      {!config.pickupLocations.length && <p className="rp-hint">No pickup spot yet. Add one, fill in the address, switch it on.</p>}
    </SectionCard>
    {config.pickupLocations.map((record, index) => {
      const areas = record.postalPrefixes ?? [];
      const area = areaModes[record.id] ?? pickupArea(areas);
      return <SectionCard key={record.id} title={record.name || 'New pickup location'}>
        <div className="dr-beside">
        <div className="rp-stack">
          <Toggle label="Show this pickup at checkout" checked={record.enabled} onChange={enabled => patch('pickupLocations', record.id, { enabled })} />
          <TextField label="Name shoppers see" value={record.name} onChange={e => patch('pickupLocations', record.id, { name: e.target.value })} />
          <SelectField label="Who can choose pickup" hint="Checked against the postal code the shopper enters at checkout." value={area} onChange={e => { const mode = e.target.value as PickupArea; setAreaModes(current => ({ ...current, [record.id]: mode })); patch('pickupLocations', record.id, { postalPrefixes: areaPrefixes(mode, areas) }); }}>
            <option value="toronto">Toronto only (postal codes starting with M)</option>
            <option value="custom">Specific postal areas…</option>
            <option value="everyone">Everyone, anywhere</option>
          </SelectField>
          {area === 'custom' && <TextArea label="Pickup postal areas" hint="M = all of Toronto. M6G = one area." value={areas.join(', ')} onChange={e => patch('pickupLocations', record.id, { postalPrefixes: postalList(e.target.value) })} />}
          <div style={GRID}>
          <TextField label="Pickup fee (CAD)" hint="Use 0 for free pickup." type="number" min={0} step="0.01" value={Number.isFinite(record.price) ? record.price : ''} onChange={e => patch('pickupLocations', record.id, { price: e.target.value === '' ? NaN : Number(e.target.value) })} />
          <TextField label="When it's ready" hint="E.g. Ready in 1–2 business days." value={record.estimate ?? ''} onChange={e => patch('pickupLocations', record.id, { estimate: e.target.value })} />
          </div>
          <div className="rp-sect" style={{ margin: '8px 0 0' }}>Where shoppers collect it</div>
          <div style={GRID} className="dr-address">{(['street', 'city', 'state', 'zip', 'country'] as const).map(field => <TextField key={field} label={{ street: 'Street address (optional)', city: 'City', state: 'Province (e.g. ON)', zip: 'Postal code (optional)', country: 'Country' }[field]} value={record.address[field]} onChange={e => patch('pickupLocations', record.id, { address: { ...record.address, [field]: e.target.value } })} />)}</div>
          <div style={GRID}>
          <TextArea label="Opening hours" rows={3} value={record.hours ?? ''} onChange={e => patch('pickupLocations', record.id, { hours: e.target.value })} />
          <TextArea label="Pickup instructions" rows={3} hint="E.g. ring the bell, bring your order number." value={record.instructions ?? ''} onChange={e => patch('pickupLocations', record.id, { instructions: e.target.value })} />
          </div>
          <div style={ROW}>{config.pickupLocations.length > 1 && <><SecondaryButton size="sm" disabled={index === 0} onClick={() => move('pickupLocations', index, -1)}>Move up</SecondaryButton><SecondaryButton size="sm" disabled={index === config.pickupLocations.length - 1} onClick={() => move('pickupLocations', index, 1)}>Move down</SecondaryButton></>}<span style={{ flex: 1 }} /><DestructiveButton size="sm" onClick={() => void remove('pickupLocations', record.id, record.name)}>Remove</DestructiveButton></div>
        </div>
        <CheckoutSlip mark={{ icon: Store, tint: 'mint' }} name={record.name || 'Local pickup'} price={money(record.price)} lines={[record.estimate, [record.address.street, record.address.city, record.address.zip].filter(Boolean).join(', '), record.hours, record.instructions]} />
        </div>
      </SectionCard>;
    })}

    <SectionCard title="Local delivery" description="Hand-delivered to nearby postal areas." actions={<SecondaryButton onClick={() => setConfig({ ...config, deliveryZones: [...config.deliveryZones, newDeliveryZone()] })}>Add delivery zone</SecondaryButton>}>
      {!config.deliveryZones.length && <p className="rp-hint">No delivery zones yet. Choose <strong>Add delivery zone</strong>, list the postal areas you deliver to, set a fee, then switch it on.</p>}
    </SectionCard>
    {config.deliveryZones.map((record, index) => <SectionCard key={record.id} title={record.name || 'New delivery zone'}>
      <div className="dr-beside">
      <div className="rp-stack">
        <Toggle label="Offer this delivery zone at checkout" checked={record.enabled} onChange={enabled => patch('deliveryZones', record.id, { enabled })} />
        <TextField label="Name shoppers see" value={record.name} onChange={e => patch('deliveryZones', record.id, { name: e.target.value })} />
        <div style={GRID}><TextField label="Delivery fee (CAD)" hint="Use 0 for free delivery." type="number" min={0} step="0.01" value={Number.isFinite(record.price) ? record.price : ''} onChange={e => patch('deliveryZones', record.id, { price: e.target.value === '' ? NaN : Number(e.target.value) })} />
        <TextField label="Smallest order (CAD)" hint="Printed books, after discounts. 0 = none." type="number" min={0} step="0.01" value={Number.isFinite(record.minimumSubtotal) ? record.minimumSubtotal : ''} onChange={e => patch('deliveryZones', record.id, { minimumSubtotal: e.target.value === '' ? NaN : Number(e.target.value) })} /></div>
        <div style={GRID}><TextArea label="Postal prefixes" rows={2} hint="Three characters each, separated by commas or new lines." value={record.postalPrefixes.join(', ')} onChange={e => patch('deliveryZones', record.id, { postalPrefixes: postalList(e.target.value) })} />
        <TextArea label="Exact postal codes" rows={2} hint="Comma or line separated." value={record.postalCodes.join(', ')} onChange={e => patch('deliveryZones', record.id, { postalCodes: postalList(e.target.value) })} /></div>
        <TextArea label="Delivery instructions shoppers see" value={record.instructions ?? ''} onChange={e => patch('deliveryZones', record.id, { instructions: e.target.value })} />
        <TextField label="When it arrives" hint="Shown to shoppers, e.g. Delivered within 2 business days." value={record.estimate ?? ''} onChange={e => patch('deliveryZones', record.id, { estimate: e.target.value })} />
        <div style={ROW}>{config.deliveryZones.length > 1 && <><SecondaryButton size="sm" disabled={index === 0} onClick={() => move('deliveryZones', index, -1)}>Move up</SecondaryButton><SecondaryButton size="sm" disabled={index === config.deliveryZones.length - 1} onClick={() => move('deliveryZones', index, 1)}>Move down</SecondaryButton></>}<span style={{ flex: 1 }} /><DestructiveButton size="sm" onClick={() => void remove('deliveryZones', record.id, record.name)}>Remove</DestructiveButton></div>
      </div>
      <CheckoutSlip mark={{ icon: Bike, tint: 'apricot' }} name={record.name || 'Local delivery'} price={money(record.price)} lines={[record.estimate, record.minimumSubtotal > 0 ? `Orders of ${money(record.minimumSubtotal)} or more` : '', record.instructions]} />
      </div>
    </SectionCard>)}
    <SectionCard title="Try a postal code" description="What a shopper there would see.">
      <div style={GRID}>
        <TextField label="Canadian postal code" placeholder="M6G 3H1" value={postal} onChange={e => setPostal(e.target.value)} />
        <TextField label="Books in the bag (CAD)" type="number" min={0} step="0.01" value={subtotal} onChange={e => setSubtotal(e.target.value)} />
      </div>
      <div role="status" style={{ marginTop: 16 }}>
        {quotes.length ? <div className="dr-tiles">{quotes.map((q, i) => <StateTile key={i} mark={{ icon: Check, tint: 'mint' }} tint="mint" name={q.name} words={q.price ? `CAD ${q.price.toFixed(2)}` : 'Free'} />)}</div>
          : <StateTile mark={{ icon: MapPin, tint: 'lilac' }} name={postal.trim() ? 'Nothing local here' : 'Type a postal code'} words={postal.trim() ? 'This shopper sees only your parcel rates.' : 'See the pickup and delivery choices a shopper there gets.'} />}
      </div>
    </SectionCard>
    {!!errors.length && <SectionCard title="Fix before saving" collapsible={false}><ul className="rp-hint" style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6, color: 'var(--os-text-bad)' }}>{errors.map(error => <li key={error}><Glyph k="✕" /> {error}</li>)}</ul></SectionCard>}
    <p role="status" className={notice ? "rp-note" : "rp-hint"} data-tone={notice ? (noticeOk ? "success" : "danger") : undefined} style={{ margin: 0 }}>{notice ? <><Glyph k={noticeOk ? '✓' : '✕'} /> {notice}</> : ''}</p>
    </fieldset>
    <SaveBar dirty={dirty} saving={busy} message={errors.length ? `Fix before saving: ${errors[0]}` : 'You have unsaved pickup & delivery changes.'}
      onSave={() => { if (!errors.length) void save(config); else setNotice(errors.join(' ')); }} onDiscard={() => { if (saved) setConfig(saved); setAreaModes({}); setNotice(''); }} />
    {confirmNode}
  </div>;
}
