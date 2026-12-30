// One launch: early buying, what happens next, and the list; once it is out, how it went.
import { useCallback, useEffect, useRef, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import toast from "react-hot-toast";
import { db } from "../../../lib/firebase";
import { DEFAULT_SETTINGS, type NotificationSettings } from "../emailDefaults";
import { plainError } from "../plainError";
import { Avatar } from "../riso/bento";
import { ActionMenu, ErrorState, LoadingState, PrimaryButton, SecondaryButton, useConfirm } from "../riso/components";
import { AfterLaunch } from "./AfterLaunch";
import { EarlyBuying } from "./EarlyBuying";
import { BarRow, LaunchHead, saveList } from "./launchParts";
import { LaunchSteps } from "./LaunchSteps";
import { launchesApi, type EarlyChoice, type LaunchPerson, type OneLaunch } from "./launchesApi";
import { choiceProblem, comingLine, count, joinBars, joinedWords, momentWords } from "./launchWords";
import { GoOnSale, type Dated } from "./PlanLaunch";

const NEWEST = 4;
const choiceOf = ({ on, who, first, picked, keep, max }: EarlyChoice): EarlyChoice => ({ on, who, first, picked, keep, max });
const openBook = (slug: string) => window.open(`${import.meta.env.BASE_URL.replace(/\/$/, "")}/books/${encodeURIComponent(slug)}`, "_blank", "noopener");
/** The words and the look each launch email is sent with. */
async function readEmails(): Promise<NotificationSettings> {
  const saved = (await getDoc(doc(db, "settings", "notifications"))).data() as any;
  const out: any = { ...DEFAULT_SETTINGS, ...saved, brand: { ...DEFAULT_SETTINGS.brand, ...saved?.brand } };
  for (const id of ["launch_joined", "launch_early", "launch_out", "launch_reminder"] as const) out[id] = { ...DEFAULT_SETTINGS[id], ...saved?.[id] };
  return out;
}

function TheList({ people, bars, onSave }: { people: LaunchPerson[]; bars: ReturnType<typeof joinBars>; onSave: () => void }) {
  const [all, setAll] = useState(false);
  return (
    <section className="ln-tile">
      <div className="ln-top"><h2>On the list</h2>{people.length > 0 && <SecondaryButton size="sm" onClick={onSave}>Download</SecondaryButton>}</div>
      <p className="ln-big">{count(people.length)}</p>
      {bars.some((b) => b.value) && <BarRow label="Readers who joined each week" bars={bars} tint="lilac" />}
      {!people.length ? <p className="ln-line">Nobody yet. Readers join from the book's page.</p> : <>
        <ul className="ln-people">{(all ? people : people.slice(0, NEWEST)).map((p) => (
          <li key={p.email}><Avatar name={p.name || p.email} /><span title={p.email}><b>{p.name || p.email}</b></span>{p.first && <em>Buys first</em>}<small>{joinedWords(p.joinedAt)}</small></li>
        ))}</ul>
        {people.length > NEWEST && <SecondaryButton size="sm" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "See fewer" : `See all ${count(people.length)}`}</SecondaryButton>}
      </>}
    </section>
  );
}

export function OneLaunchPage({ id, round, onBack, onDate }: { id: string; round: number; onBack: () => void; onDate: (l: Dated) => void }) {
  const [launch, setLaunch] = useState<OneLaunch | null>(null);
  const [failed, setFailed] = useState("");
  const [choice, setChoice] = useState<EarlyChoice | null>(null);
  const [emails, setEmails] = useState<NotificationSettings | null>(null);
  const [busy, setBusy] = useState("");
  const [selling, setSelling] = useState(false);
  const [confirm, confirmNode] = useConfirm();
  const alive = useRef(true), asked = useRef(0), saving = useRef<Promise<unknown>>(Promise.resolve());

  // An answer that a newer question overtook is dropped, so an older choice never comes back on screen.
  // `sent`: the choice this answer is about. Something changed since then stays, and saves itself next.
  const load = useCallback(async (quiet = false, sent: EarlyChoice | null = null) => {
    const mine = ++asked.current;
    if (!quiet) setFailed("");
    try {
      const found = await launchesApi.one(id);
      if (!alive.current || mine !== asked.current) return;
      setLaunch(found); setChoice((now) => (sent && now !== sent ? now : found.early ? choiceOf(found.early) : null));
    } catch (err) {
      if (alive.current && mine === asked.current) { if (quiet) toast.error(plainError(err, "This page couldn't be brought up to date")); else setFailed(plainError(err, "This launch couldn't be loaded")); }
    }
  }, [id]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { void load(round > 0); }, [load, round]);
  useEffect(() => { readEmails().then((e) => { if (alive.current) setEmails(e); }, (err) => console.warn("[admin] launch emails", err)); }, []);

  const saved = launch?.early || null;
  const problem = choice && saved ? choiceProblem(choice, saved.copies) : "";
  const dirty = !!(choice && saved && JSON.stringify(choice) !== JSON.stringify(choiceOf(saved)));
  // The sentence saves itself a moment after the last change; nothing in it reaches a reader before the button is pressed.
  useEffect(() => {
    if (!dirty || problem || !choice || busy) return undefined;
    const timer = setTimeout(() => {
      // One save at a time, so an older one can't land last.
      saving.current = saving.current.then(() => launchesApi.plan(id, choice)).then(() => load(true, choice), (err) => { if (alive.current) { toast.error(plainError(err, "Early buying wasn't saved")); void load(true, choice); } });
    }, 500);
    return () => clearTimeout(timer);
  }, [dirty, problem, choice, id, load, busy]);

  if (failed) return <div className="rp-stack ln"><LaunchHead title="Launch" line="" onBack={onBack} /><ErrorState title="This launch couldn't be opened" description={failed} onRetry={() => { void load(); }} /></div>;
  if (!launch) return <div className="rp-stack ln"><LaunchHead title="Launch" line="Opening it now." onBack={onBack} /><LoadingState label="Opening this launch…" /></div>;

  const mailOn = (k: "launch_joined" | "launch_early" | "launch_out" | "launch_reminder") => emails?.[k]?.enabled !== false;
  const run = async (name: string, work: () => Promise<unknown>, done: string, failure: string) => {
    setBusy(name);
    try { await work(); toast.success(done); } catch (err) { toast.error(plainError(err, failure)); }
    await load(true);
    if (alive.current) setBusy("");
  };
  if (!launch.upcoming) {
    const waiting = launch.results?.waiting || 0;
    const remind = async () => {
      if (!(await confirm({ title: "Send one reminder?", message: `${waiting === 1 ? "The 1 reader" : `The ${count(waiting)} readers`} still waiting ${waiting === 1 ? "gets" : "each get"} one email now. You can only do this once for ${launch.title}.`, confirmLabel: "Send it", safe: true }))) return;
      await run("remind", () => launchesApi.remind(id, launch.title), "The reminder is on its way", "The reminder wasn't sent");
    };
    return (
      <div className="rp-stack ln">
        <LaunchHead title={launch.title} line={`Went on sale ${momentWords(launch.launchedAt)}`} onBack={onBack}><SecondaryButton onClick={() => saveList(launch.title, launch.people)}>Download the list</SecondaryButton></LaunchHead>
        <AfterLaunch launch={launch} onRemind={() => { void remind(); }} reminding={busy === "remind"} mailOn={mailOn("launch_reminder")} />
        {confirmNode}
      </div>
    );
  }

  const early = saved!, ready = early.on && !early.open && !early.openedAt;
  const openEarly = async () => {
    const { mailed, others } = early.reach, all = mailed + others;
    if (!(await confirm({ title: "Open early buying?", message: `${all === 1 ? "1 reader" : `${count(all)} readers`} can buy ${launch.title} straight away. ${mailed && mailOn("launch_early") ? `${mailed === 1 ? "One of them gets" : `${count(mailed)} of them get`} an email now, and who gets in can't be changed after this.` : "Who gets in can't be changed after this."}`, confirmLabel: "Open early buying", safe: true }))) return;
    await run("open", () => launchesApi.open(id, launch.title), "Early buying is open", "Early buying didn't open");
  };
  const onSwitch = async () => {
    if (!choice) return;
    if (!early.open) { setChoice({ ...choice, on: !choice.on }); return; }
    if (!(await confirm({ title: "Close early buying?", message: `Nobody can buy ${launch.title} until you open it again or put it on sale. Orders already placed stay as they are.`, confirmLabel: "Close it" }))) return;
    await run("close", () => launchesApi.close(id, launch.title, choiceOf(early)), "Early buying is closed", "Early buying wasn't closed");
  };
  // Opened before, closed, and switched on again: the same readers get back in, and nobody is emailed twice.
  const reopen = early.on && !early.open && !!early.openedAt;
  return (
    <div className="rp-stack ln">
      <LaunchHead title={launch.title} line={comingLine(launch.date, early.open)} onBack={onBack}>
        <ActionMenu label={`More for ${launch.title}`} actions={[
          { label: launch.date ? "Change the date" : "Add a date", onSelect: () => onDate(launch) },
          ...((ready || reopen) && !launch.draft ? [{ label: "Put it on sale now", onSelect: () => setSelling(true) }] : []),
          { label: "Edit the book", onSelect: () => { window.location.hash = `#catalog/book/${encodeURIComponent(id)}`; } },
        ]} />
        {!launch.draft && <SecondaryButton onClick={() => openBook(launch.slug)}>See the book page</SecondaryButton>}
        {launch.draft ? <PrimaryButton onClick={() => { window.location.hash = `#catalog/book/${encodeURIComponent(id)}`; }}>Publish the book</PrimaryButton>
          : ready || reopen ? <PrimaryButton busy={busy === "open"} disabled={dirty || !!problem || (ready && !(early.reach.mailed + early.reach.others))} onClick={() => { void (reopen ? run("open", () => launchesApi.open(id, launch.title), "Early buying is open again", "Early buying didn't open") : openEarly()); }}>Open early buying</PrimaryButton>
          : <PrimaryButton disabled={dirty} onClick={() => setSelling(true)}>Put it on sale</PrimaryButton>}
      </LaunchHead>
      {launch.draft && <p className="rp-note ln-draft">This book is still a draft, so readers can't see it or join its list yet.</p>}
      {choice && <EarlyBuying id={id} saved={early} choice={choice} onChange={setChoice} onSwitch={() => { void onSwitch(); }} mailOn={mailOn("launch_early")} problem={problem} saving={dirty && !problem} />}
      <LaunchSteps launch={launch} settings={emails} first={(launch.people.find((p) => p.first && p.name)?.name || "").split(" ")[0]}>
        <TheList people={launch.people} bars={joinBars(launch.weeks)} onSave={() => saveList(launch.title, launch.people)} />
      </LaunchSteps>
      <GoOnSale launch={selling ? { id, title: launch.title, date: launch.date, copies: early.copies } : null} waiting={launch.people.length - early.bought.onList} mailOn={mailOn("launch_out")} onClose={() => setSelling(false)}
        onDone={(preorder) => { setSelling(false); toast.success(`${launch.title} is ${preorder ? "open for pre-orders" : "on sale"}. How it goes shows under Already out.`); onBack(); }} />
      {confirmNode}
    </div>
  );
}
