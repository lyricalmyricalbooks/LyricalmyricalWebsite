// Fewer, a number, more: for a few copies. The number is read out as it changes.
import { Round } from "./kit";

export const Stepper = ({ label, value, max = 999, min = 0, onChange }: { label: string; value: number; max?: number; min?: number; onChange: (v: number) => void }) => (
  <span className="ctr2" role="group" aria-label={label}>
    <Round n="minus" label="One fewer" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} />
    <b aria-live="polite">{value}</b>
    <Round n="plus" label="One more" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} />
  </span>
);
