// Promote › Launches (30 December 2026): who is waiting for each coming book, early buying for chosen readers, and how each
// launch went. A launch is a Coming soon book; nothing opens or goes on sale by itself. The rules live in functions/launches.js.
import "../look/launches.css";
import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { ActionMenu, EmptyState, ErrorState, LoadingState, PrimaryButton, SecondaryButton, SectionCard, StatusBadge } from "../riso/components";
import { BarRow, Cover, downloadList, LaunchHead } from "./launchParts";
import { launchesApi, type LaunchList } from "./launchesApi";
import { count, dayWords, joinBars, momentWords, takings } from "./launchWords";
import { OneLaunchPage } from "./OneLaunch";
import { ChangeDate, PlanLaunch, type Dated } from "./PlanLaunch";

const LINE = "Who is waiting for each coming book.";
const nextLine = (l: LaunchList["upcoming"][number]) => {
  const when = l.date ? `${dayWords(l.date)}.` : "No date yet.";
  if (l.draft) return `${when} Still a draft, so readers can't see it.`;
  if (l.open) return `${when} Early buying is open.`;
  const n = l.early?.people || 0;
  if (l.early) return `${when} ${n ? `${count(n)} ${n === 1 ? "reader" : "readers"} can buy it first.` : "Early buying is ready to open."}`;
  return `${when} ${l.waiting ? `${count(l.waiting)} ${l.waiting === 1 ? "reader is" : "readers are"} waiting.` : "Nobody has joined its list yet."}`;
};

export function Launches({ openId, onOpen }: { openId?: string; onOpen: (id?: string) => void }) {
  const [list, setList] = useState<LaunchList | null>(null);
  const [failed, setFailed] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [dating, setDating] = useState<Dated | null>(null);
  // Goes up when something changed, so an open launch reads itself again.
  const [round, setRound] = useState(0);
  const alive = useRef(true);
  const load = useCallback(async () => {
    setFailed(false);
    try { const found = await launchesApi.list(); if (alive.current) setList(found); } catch (err) { console.warn("[admin] launches", err); if (alive.current) setFailed(true); }
  }, []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  // Read when the list is on screen: coming back from a launch shows what changed there.
  useEffect(() => { if (!openId) void load(); }, [openId, load]);
  const changed = () => { setRound((n) => n + 1); if (!openId) void load(); };

  const dialogs = <>
    <PlanLaunch open={planning} onClose={() => setPlanning(false)} onPlanned={(id) => { setPlanning(false); toast.success("Your launch is planned"); onOpen(id); }} />
    <ChangeDate launch={dating} onClose={() => setDating(null)} onChanged={() => { setDating(null); toast.success("Date saved"); changed(); }} />
  </>;
  if (openId) return <><OneLaunchPage key={openId} id={openId} round={round} onBack={() => onOpen()} onDate={setDating} />{dialogs}</>;

  const plan = <PrimaryButton onClick={() => setPlanning(true)}>Plan a launch</PrimaryButton>;
  if (failed && !list) return <div className="rp-stack ln"><LaunchHead title="Launches" line={LINE} /><ErrorState title="Your launches couldn't be loaded" description="Nothing has changed. Check your connection, then try again." onRetry={() => { void load(); }} /></div>;
  if (!list) return <div className="rp-stack ln"><LaunchHead title="Launches" line={LINE} /><LoadingState label="Loading your launches…" /></div>;

  const { upcoming, past, weeks } = list;
  if (!upcoming.length && !past.length) return (
    <div className="rp-stack ln">
      <LaunchHead title="Launches" line={LINE} />
      <EmptyState title="Gather readers before a book is out" description="Choose a book. Your website shows it as Coming soon with a list to join, and everyone on the list hears from you when it's out." action={plan} />
      {dialogs}
    </div>
  );
  const next = upcoming.find((l) => !l.draft) || upcoming[0], last = past[0];
  const total = upcoming.reduce((n, l) => n + l.waiting, 0);
  return (
    <div className="rp-stack ln">
      <LaunchHead title="Launches" line={LINE}>{plan}</LaunchHead>
      <div className="ln-board">
        <section className="ln-tile ln-lead" data-tint="lilac">
          <div>
            <h2>Next launch</h2>
            {next ? <>
              <p className="ln-big ln-name" data-long={next.title.length > 24 || undefined}>{next.title}</p>
              <p className="ln-line">{nextLine(next)}</p>
              <SecondaryButton onClick={() => onOpen(next.id)}>Open</SecondaryButton>
            </> : <><p className="ln-big ln-name">Nothing planned</p><p className="ln-line">Choose a book and start its list.</p></>}
          </div>
          {next && <span className="ln-art"><Cover book={next} big /></span>}
        </section>
        <section className="ln-tile">
          <h2>Readers waiting</h2>
          <p className="ln-big">{count(total)}</p>
          {weeks.some((w) => w.n) ? <BarRow label="Readers who joined each week" bars={joinBars(weeks)} tint="lilac" /> : <p className="ln-line">{total ? "Nobody new in the last four weeks." : "They show here as they join."}</p>}
        </section>
        <section className="ln-tile" data-tint="mint">
          <h2>Last launch</h2>
          {last ? <>
            <p className="ln-big ln-money">{takings(last.firstDay)}</p>
            <p className="ln-line">{last.title}, first day</p>
            <SecondaryButton onClick={() => onOpen(last.id)}>See how it went</SecondaryButton>
          </> : <p className="ln-line">How your next launch went shows here once the book is out.</p>}
        </section>
      </div>
      {upcoming.length > 0 && (
        <SectionCard flush collapsible={false} mark={null} title="Coming up">
          <ul className="ln-rows">{upcoming.map((l) => (
            <li key={l.id}>
              <Cover book={l} />
              <button type="button" className="ln-who" onClick={() => onOpen(l.id)}><strong>{l.title}</strong>{l.author && <em>{l.author}</em>}</button>
              <span className="ln-when">{l.date ? dayWords(l.date) : "No date yet"}{l.draft ? <StatusBadge>Draft</StatusBadge> : l.open && <StatusBadge tone="success">Early buying is open</StatusBadge>}</span>
              <span className="ln-num"><b>{count(l.waiting)}</b> waiting</span>
              <SecondaryButton size="sm" onClick={() => onOpen(l.id)} aria-label={`Open ${l.title}`}>Open</SecondaryButton>
              <ActionMenu label={`More for ${l.title}`} actions={[
                { label: l.date ? "Change the date" : "Add a date", onSelect: () => setDating(l) },
                { label: "Download the list", onSelect: () => { void downloadList(l.id, l.title); } },
              ]} />
            </li>
          ))}</ul>
        </SectionCard>
      )}
      {past.length > 0 && (
        <SectionCard flush collapsible={false} mark={null} title="Already out">
          <ul className="ln-rows">{past.map((l) => (
            <li key={l.id}>
              <Cover book={l} />
              <button type="button" className="ln-who" onClick={() => onOpen(l.id)}><strong>{l.title}</strong>{l.author && <em>{l.author}</em>}</button>
              <span className="ln-when">{momentWords(l.launchedAt)}</span>
              <span className="ln-num"><b>{takings(l.firstDay)}</b> first day</span>
              <SecondaryButton size="sm" onClick={() => onOpen(l.id)} aria-label={`Results for ${l.title}`}>Results</SecondaryButton>
              <ActionMenu label={`More for ${l.title}`} actions={[{ label: "Download the list", onSelect: () => { void downloadList(l.id, l.title); } }]} />
            </li>
          ))}</ul>
        </SectionCard>
      )}
      {dialogs}
    </div>
  );
}
