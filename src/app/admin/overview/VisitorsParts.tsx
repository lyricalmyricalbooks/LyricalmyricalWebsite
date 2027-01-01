// The pieces every Visitors sub tab is drawn with on the computer.
import type { ReactNode } from "react";
import type { Order } from "./overviewInsights";

export const count = (n: number) => n.toLocaleString("en-CA");
export const plural = (n: number, one: string, more = `${one}s`) => `${count(n)} ${n === 1 ? one : more}`;
/** The orders behind a number. */
export type Behind = { title: string; orders: Order[]; extra?: (o: Order) => string | undefined; note?: string; /** One thing to do about them, under the list. */ action?: { label: string; run: () => void } };

export const Head = ({ title, children }: { title: string; children?: ReactNode }) => <div className="ovp-card-head"><h2 className="ovp-h2">{title}</h2>{children}</div>;
export const Go = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => <button type="button" className="ovv-go" onClick={onClick}>{children}</button>;
/** A named bar: what it is, its figures, and how long it is beside the longest. */
export function Line({ name, figures, part, tint = "sky", badge, onClick, on, end }: { name: ReactNode; figures: ReactNode; part: number; tint?: string; badge?: string | null; onClick?: () => void; on?: boolean; /** A button beside the bar. */ end?: ReactNode }) {
  const inside = <><span className="ovv-line-name">{name}{badge && <em>{badge}</em>}</span><span className="ovv-line-figures">{figures}</span><span className="ovv-track"><i data-tint={tint} style={{ width: `${part > 0 ? Math.max(1.5, Math.min(100, part * 100)) : 0}%` }} /></span></>;
  return <li>{onClick ? <button type="button" className="ovv-line" aria-pressed={on} onClick={onClick}>{inside}</button> : <div className="ovv-line">{inside}</div>}{end}</li>;
}
