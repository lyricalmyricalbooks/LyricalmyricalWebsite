// Pickup and local delivery as the admin edits them: what is saved, what a new place starts with, and the one-press switch.
// Settings › Shipping › Pickup & local on a computer and the phone app both use it.
import { useEffect, useState } from 'react';
import { adminApi } from './api';
import type { LocalFulfillmentConfig } from '../features/site/types';
import { validateLocalFulfillment } from '../features/site/localFulfillment';

const NO_LOCAL = { enabled: false, pickupLocations: [], deliveryZones: [] };
// Toronto postal codes all begin with M.
const TORONTO_AREA = ['M'];
export const newTorontoPickup = () => ({ id: crypto.randomUUID(), enabled: false, name: 'Local pickup', price: 0, postalPrefixes: [...TORONTO_AREA], address: { street: '', city: 'Toronto', state: 'ON', zip: '', country: 'Canada' }, instructions: 'Free pickup for those in Toronto. We\u2019ll email you the pickup details.', hours: '', estimate: '' });
export const newDeliveryZone = () => ({ id: crypto.randomUUID(), enabled: false, name: '', price: 0, minimumSubtotal: 0, postalPrefixes: [] as string[], postalCodes: [] as string[], instructions: '', estimate: '' });

/** The one switch "free pickup in Toronto": on makes a Toronto pickup when there is none; off switches every place off. */
export const withQuickPickup = (base: LocalFulfillmentConfig, on: boolean): LocalFulfillmentConfig => {
  const locations = base.pickupLocations.length ? base.pickupLocations : [newTorontoPickup()];
  return on
    ? { ...base, enabled: true, pickupLocations: locations.map((location, index) => index === 0 ? { ...location, enabled: true, address: { ...location.address, state: location.address.state || 'ON', country: location.address.country || 'Canada' } } : location) }
    : { ...base, pickupLocations: base.pickupLocations.map(location => ({ ...location, enabled: false })) };
};
export const quickPickupOn = (config: LocalFulfillmentConfig) => config.enabled && config.pickupLocations.some(location => location.enabled);

/** Who can choose a pickup place: everyone, Toronto (codes starting with M), or a list of their own. */
export type PickupArea = 'toronto' | 'custom' | 'everyone';
export const pickupArea = (prefixes: string[] = []): PickupArea => (!prefixes.length ? 'everyone' : prefixes.length === 1 && prefixes[0].trim().toUpperCase() === 'M' ? 'toronto' : 'custom');
export const areaPrefixes = (area: PickupArea, now: string[] = []): string[] => (area === 'toronto' ? [...TORONTO_AREA] : area === 'everyone' ? [] : now.length ? now : ['M']);
/** "M6G, M5" typed with commas or new lines. */
export const postalList = (typed: string): string[] => typed.split(/[,\n]/).map(v => v.trim()).filter(Boolean);

/** What is stored, with anything missing or of the wrong kind made safe to edit. */
export function readLocal(raw: any): LocalFulfillmentConfig {
  const text = (value: unknown) => typeof value === 'string' ? value : '';
  const records = (value: unknown) => Array.isArray(value) ? value : [];
  const common = (record: any) => ({ ...record, id: text(record?.id) || crypto.randomUUID(), enabled: record?.enabled === true, name: text(record?.name), price: typeof record?.price === 'number' ? record.price : NaN, instructions: text(record?.instructions), estimate: text(record?.estimate) });
  return { enabled: raw.enabled === true, pickupLocations: records(raw.pickupLocations).map(record => ({ ...common(record), hours: text(record?.hours), postalPrefixes: records(record?.postalPrefixes).map(text), address: Object.fromEntries(['street', 'city', 'state', 'zip', 'country'].map(field => [field, text(record?.address?.[field])])) as any })), deliveryZones: records(raw.deliveryZones).map(record => ({ ...common(record), minimumSubtotal: typeof record?.minimumSubtotal === 'number' ? (record as any).minimumSubtotal : NaN, postalPrefixes: records(record?.postalPrefixes).map(text), postalCodes: records(record?.postalCodes).map(text) })) };
}

export function useLocalFulfillmentDraft(load = true) {
  const [config, setConfig] = useState<LocalFulfillmentConfig>({ enabled: false, pickupLocations: [], deliveryZones: [] });
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // What is saved in Firestore, so the quick pickup switch can save only its own change.
  const [saved, setSaved] = useState<LocalFulfillmentConfig | null>(null);
  useEffect(() => {
    if (!load) return;
    let active = true;
    adminApi.getSettings().then(settings => {
      if (!active) return;
      const raw = settings.localFulfillment ?? NO_LOCAL;
      const next = readLocal(raw);
      setConfig(next);
      setSaved(next);
      if (validateLocalFulfillment(raw).length) setNotice('Saved local configuration needs repair. Review all fields before saving.');
      setLoaded(true);
    }).catch(() => { if (active) setNotice('Could not load local fulfillment. Reload before saving.'); });
    return () => { active = false; };
  }, [load]);
  return { config, setConfig, notice, setNotice, busy, setBusy, loaded, saved, setSaved };
}
