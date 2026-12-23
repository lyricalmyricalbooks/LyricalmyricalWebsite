import { useState } from "react";
import { Printer } from "lucide-react";
import type { Print } from "./assistantApi";

const label = ({ what, ids }: Print) => (what === "pick" ? `Print the pick list for ${ids.length} ${ids.length === 1 ? "order" : "orders"}` : `Print ${ids.length} packing ${ids.length === 1 ? "slip" : "slips"}`);

/** The same papers as Orders prints, from the orders as they are when the button is pressed. */
async function print({ what, ids }: Print) {
  const [{ adminApi }, { printOrders }, { getCopy }] = await Promise.all([import("../api"), import("../orderPrint"), import("../../features/site/storeCopy")]);
  const [orders, settings] = await Promise.all([
    Promise.all(ids.map((id) => adminApi.getOrderById(id))),
    adminApi.getPublicSettings().catch(() => null) as Promise<any>,
  ]);
  const there = orders.filter((o) => !!o);
  if (!there.length) throw new Error("none left");
  printOrders(there, what === "pick", settings ? { name: getCopy(settings.design || {}, "siteName"), location: settings.location } : {});
}

/** Papers to print, a button each, under the answer that offered them. */
export function PrintButtons({ prints, quiet = false }: { prints: Print[]; /** Beside a main button of its own. */ quiet?: boolean }) {
  const [busy, setBusy] = useState(-1);
  const [problem, setProblem] = useState(false);
  const press = async (one: Print, i: number) => {
    setBusy(i); setProblem(false);
    try { await print(one); } catch (err) { console.warn("[assistant] print", err); setProblem(true); }
    setBusy(-1);
  };
  return (
    <>
      <div className="as-answer">
        {prints.map((one, i) => (
          <button key={i} type="button" className={`as-btn as-btn-icon${quiet ? " as-btn-sm" : " as-btn-ink"}`} disabled={busy >= 0} aria-busy={busy === i || undefined} onClick={() => void press(one, i)}><Printer size={16} aria-hidden />{busy === i ? "One moment…" : label(one)}</button>
        ))}
      </div>
      {problem && <p className="as-problem" role="alert">Those orders couldn't be loaded. Check your internet and try again.</p>}
    </>
  );
}
