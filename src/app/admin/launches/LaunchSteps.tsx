// "What happens": the steps of one launch, and the email that goes with each, drawn as the reader gets it.
import { useRef, useState, type ReactNode } from "react";
import { compilePreviewHtml } from "../emailPreview";
import { fillSample } from "../emailTemplateChecks";
import { DEFAULT_SETTINGS, type NotificationSettings, type TemplateKey } from "../emailDefaults";
import { openEmailWords } from "../emailFocus";
import { SecondaryButton } from "../riso/components";
import type { OneLaunch } from "./launchesApi";
import { count, dayWords, momentWords } from "./launchWords";

type Step = { id: TemplateKey; when: string; title: string; words: string; note: string; done: boolean };
const readers = (n: number, verb: [string, string]) => `${count(n)} ${n === 1 ? `reader ${verb[0]}` : `readers ${verb[1]}`}`;

export function stepsOf(l: OneLaunch, mailOn: (id: TemplateKey) => boolean): Step[] {
  const e = l.early, on = !!e?.on, waiting = l.people.length, rest = waiting - (e?.bought.onList || 0);
  const off = "This email is switched off.";
  return [
    { id: "launch_joined", when: "Now", done: true, title: "Readers join the list", words: l.draft ? "Once you publish the book" : `${readers(waiting, ["is", "are"])} waiting`, note: mailOn("launch_joined") ? "Goes to each reader as they join." : off },
    ...(on ? [{ id: "launch_early" as const, done: e.open, when: e.open ? `Since ${momentWords(e.openedAt)}` : "When you press the button", title: e.open ? "Early buying is open" : "Early buying opens", note: mailOn("launch_early") ? "Each reader gets their own link. It works for them alone." : off,
      words: e.openedAt ? `${count(e.bought.people)} of ${readers(e.reach.mailed + e.reach.others, ["has", "have"])} bought it` : mailOn("launch_early") ? (e.reach.mailed ? `${readers(e.reach.mailed, ["gets", "get"])} an email` : "They buy it by signing in") : "Nobody gets an email" }] : []),
    { id: "launch_out", when: "When you press the button", done: false, title: "On sale to everyone", note: mailOn("launch_out") ? "Anyone who already bought is left out." : off,
      words: !mailOn("launch_out") ? "Nobody gets an email" : e?.bought.onList ? (rest ? `The other ${count(rest)} on the list ${rest === 1 ? "gets" : "get"} an email` : "Everyone on the list has bought it") : on ? "Everyone else on the list gets an email" : waiting ? `${readers(waiting, ["gets", "get"])} an email` : "Everyone on the list gets an email" },
  ];
}

/** The email of one step, as the reader gets it. */
export function letterOf(id: TemplateKey, launch: OneLaunch, data: NotificationSettings, first: string) {
  const values = { item_title: launch.title, launch_date: launch.date ? `on ${dayWords(launch.date)}` : "soon", customer_name: first || "Maya" };
  return {
    subject: fillSample(id, data[id]?.subject || DEFAULT_SETTINGS[id].subject, values),
    html: compilePreviewHtml(id, data, null, { values, cover: launch.photo, foot: id === "launch_joined" ? "You asked to hear about this book. Leave the list." : "Don't want emails like this? Unsubscribe." }),
  };
}

/** The letter itself. No script can run in it; its height is read so it never scrolls inside the page. */
export function Letter({ html, title, className = "ln-letter" }: { html: string; title: string; className?: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(560);
  const fit = () => {
    const doc = ref.current?.contentDocument;
    if (!doc?.body) return;
    const size = () => setHeight(Math.max(320, Math.ceil(doc.body.scrollHeight)));
    size();
    // Pictures arrive after the page does.
    for (const img of Array.from(doc.images)) if (!img.complete) img.addEventListener("load", size, { once: true });
  };
  return <iframe ref={ref} className={className} srcDoc={html} sandbox="allow-same-origin" title={title} style={{ height }} onLoad={fit} />;
}

export function LaunchSteps({ launch, settings, first, children }: { launch: OneLaunch; settings: NotificationSettings | null; /** One reader who buys first, named in their email. */ first: string; children: ReactNode }) {
  const data = settings || DEFAULT_SETTINGS;
  const steps = stepsOf(launch, (id) => data[id]?.enabled !== false);
  // Opens on what comes next: early buying while it waits to open, else the sale.
  const upNext = steps.findIndex((s) => !s.done);
  const [picked, setPicked] = useState<TemplateKey | null>(null);
  const at = Math.max(0, picked ? steps.findIndex((s) => s.id === picked) : upNext);
  const step = steps[at] || steps[0];
  const { subject, html } = letterOf(step.id, launch, data, first);
  return (
    <div className="ln-two">
      <div className="ln-side">
        <section className="ln-tile ln-steps"><h2>What happens</h2>
          <ol>{steps.map((s, i) => <li key={s.id} data-done={s.done || undefined} data-on={i === at || undefined}><button type="button" aria-pressed={i === at} onClick={() => setPicked(s.id)}><em>{s.when}</em><strong>{s.title}</strong><span>{s.words}</span></button></li>)}</ol>
        </section>
        {children}
      </div>
      <section className="ln-tile ln-mail" aria-label="The email for this step">
        <div className="ln-top"><div><h2>{subject}</h2><p className="ln-line">{step.note}</p></div><SecondaryButton size="sm" onClick={() => openEmailWords(step.id)}>Change the words</SecondaryButton></div>
        <Letter key={step.id} html={html} title={`The email “${subject}”`} />
      </section>
    </div>
  );
}
