// "Your best readers can buy it before everyone else": early buying for one launch, as a sentence to fill in.
import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Avatar } from "../riso/bento";
import { launchesApi, type EarlyChoice, type EarlyState, type EarlyWho } from "./launchesApi";
import { count, keepChoices, keepWords, MOST, mostWords, reachLine, WHO, whoLabel } from "./launchWords";

const OTHER = "other";
const wholeOf = (text: string, max: number) => Math.min(max, Math.max(0, Math.floor(Number(text)) || 0));

function Pick({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return <select className="ln-pick" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>;
}
function Count({ label, value, onChange, max }: { label: string; value: number; onChange: (n: number) => void; max: number }) {
  return <input className="ln-pick ln-count" type="number" inputMode="numeric" min={1} max={max} aria-label={label} value={value || ""} onChange={(e) => onChange(wholeOf(e.target.value, max))} />;
}
/** One of the offered numbers, or any other typed beside it. */
function NumberPick({ label, value, choices, words, max, onChange }: { label: string; value: number; choices: number[]; words: (n: number) => string; max: number; onChange: (n: number) => void }) {
  const [own, setOwn] = useState(!choices.includes(value));
  return <>
    <Pick label={label} value={own ? OTHER : String(value)} onChange={(v) => { setOwn(v === OTHER); if (v !== OTHER) onChange(Number(v)); }}>
      {choices.map((n) => <option key={n} value={n}>{words(n)}</option>)}
      <option value={OTHER}>Another number</option>
    </Pick>
    {own && <Count label={`${label}, another number`} value={value} max={max} onChange={onChange} />}
  </>;
}

/** "Readers I pick": found by a few letters of their name or address. */
function PickReaders({ id, picked, onChange }: { id: string; picked: string[]; onChange: (picked: string[]) => void }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ email: string; name: string }[] | null>(null);
  useEffect(() => {
    const words = q.trim();
    if (words.length < 2) { setFound(null); return undefined; }
    let alive = true;
    const timer = setTimeout(() => { launchesApi.find(id, words).then((people) => { if (alive) setFound(people); }, () => { if (alive) setFound([]); }); }, 300);
    return () => { alive = false; clearTimeout(timer); };
  }, [id, q]);
  const typed = q.trim().toLowerCase(), isAddress = /^[^\s@/]+@[^\s@/]+\.[^\s@/]{2,}$/.test(typed);
  const offered = [...(found || []).filter((p) => !picked.includes(p.email)), ...(found && isAddress && !picked.includes(typed) && !found.some((p) => p.email === typed) ? [{ email: typed, name: "" }] : [])];
  const add = (email: string) => { onChange([...picked, email]); setQ(""); };
  return (
    <div className="ln-choose">
      <input className="ln-pick ln-find" type="search" aria-label="Find a reader by name or email address" placeholder="Name or email address" value={q} onChange={(e) => setQ(e.target.value)} />
      {found && <ul className="ln-found" aria-label="Readers found">
        {offered.map((p) => <li key={p.email}><button type="button" onClick={() => add(p.email)}><strong>{p.name || p.email}</strong>{p.name && <span>{p.email}</span>}<b>Add</b></button></li>)}
        {!offered.length && <li><p>{found.length ? "You have picked them already." : "Nobody by that name. Type their whole email address to add them."}</p></li>}
      </ul>}
      {picked.length > 0 && <ul className="ln-picked" aria-label="Readers you picked">{picked.map((email) => (
        <li key={email}>{email}<button type="button" aria-label={`Remove ${email}`} onClick={() => onChange(picked.filter((e) => e !== email))}><X size={14} aria-hidden /></button></li>
      ))}</ul>}
    </div>
  );
}

export function EarlyBuying({ id, saved, choice, onChange, onSwitch, mailOn, problem, saving }: {
  id: string; saved: EarlyState; choice: EarlyChoice; onChange: (next: EarlyChoice) => void; onSwitch: () => void; mailOn: boolean; problem: string;
  /** The choice on screen isn't what the shop has yet. */ saving: boolean;
}) {
  const set = (patch: Partial<EarlyChoice>) => onChange({ ...choice, ...patch });
  const { who, first } = choice, have = saved.copies, settled = !!saved.openedAt;
  const [otherFirst, setOtherFirst] = useState(who === "first" && first !== 20);
  const head = (
    <div className="ln-top">
      <h2>{saved.open ? "Early buying is open" : "Early buying"}</h2>
      <span className="ln-switch-wrap">{saving && <small role="status">Saving…</small>}<button type="button" role="switch" className="ln-switch" aria-checked={choice.on} aria-label="Early buying" onClick={onSwitch} /></span>
    </div>
  );
  if (!choice.on) return <section className="ln-tile ln-early" data-tint="lilac">{head}<p className="ln-say ln-off">Let your best readers buy it before everyone else.</p></section>;
  const pickWho = (v: string) => {
    setOtherFirst(v === OTHER);
    if (v === OTHER) set({ who: "first", first: first && first !== 20 ? first : 50 });
    else set({ who: v as EarlyWho, ...(v === "first" ? { first: 20 } : {}) });
  };
  const { mailed, others, names } = saved.reach, all = mailed + others;
  return (
    <section className="ln-tile ln-early" data-tint="lilac">
      {head}
      <p className="ln-say">
        {settled ? <b>{whoLabel(choice)}</b> : <Pick label="Who buys first" value={who === "first" && otherFirst ? OTHER : who} onChange={pickWho}>
          {WHO.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
          <option value={OTHER}>The first to join, another number</option>
        </Pick>}
        {!settled && who === "first" && otherFirst && <> <Count label="How many readers" value={first} max={5000} onChange={(n) => set({ first: n })} /></>}
        {" "}can buy it before everyone else.
      </p>
      {!settled && who === "picked" && <PickReaders id={id} picked={choice.picked} onChange={(picked) => set({ picked })} />}
      <p className="ln-say ln-say2">
        {have ? <>Keep <NumberPick label="Kept for everyone else" value={choice.keep} choices={keepChoices(have)} words={(n) => keepWords(n, have)} max={Math.max(1, have - 1)} onChange={(keep) => set({ keep })} /> for everyone else, and let each reader buy </> : <>Let each reader buy </>}
        <NumberPick label="Most each reader can buy" value={choice.max} choices={MOST} words={mostWords} max={99} onChange={(max) => set({ max })} />.
      </p>
      {problem ? <p className="ln-problem" role="alert">{problem}</p> : (
        <div className="ln-reach" aria-live="polite" data-wait={saving || undefined}>
          {settled ? <><b>{count(saved.bought.people)}</b><p>of {count(all)} {all === 1 ? "reader has" : "readers have"} bought it{saved.bought.copies > saved.bought.people ? `, ${count(saved.bought.copies)} copies in all` : ""}.{saved.left > 0 ? ` ${count(saved.sent)} of ${count(mailed)} emails have gone out. The rest follow by themselves.` : ""}{!saved.open ? " Early buying is closed for now." : ""}</p></> : <>
            {all > 0 && <b>{count((mailOn && mailed) || all)}</b>}
            {names.length > 0 && <span aria-hidden="true">{names.map((n) => <Avatar key={n} name={n} />)}</span>}
            <p>{reachLine(choice, saved.reach, mailOn)}</p>
          </>}
        </div>
      )}
    </section>
  );
}
