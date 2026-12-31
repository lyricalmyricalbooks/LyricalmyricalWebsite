import { useEffect, useState, type CSSProperties } from "react";
import { deleteField, doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import toast from "react-hot-toast";
import { ShieldCheck } from "lucide-react";
import { db } from "../../lib/firebase";
import { HowTo, friendlyError } from "./settingsLayout";
import { CLAUDE_CAPS, DEFAULT_CLAUDE_CAP, checkClaude, claudeKeyProblem, claudeMeter, usd, type ClaudeChoice } from "./aiWriter";
import { loadAssistant, saveLimit, useAssistant } from "./assistant/assistantStore";
import { GhostButton, PrimaryButton, SecondaryButton, SectionCard, SelectField, StatusBadge, TextArea, TextField, useConfirm } from "./riso/components";
import { Glyph } from "./riso/bento";

type Check = { ok: boolean; message: string } | null;
type Saver = (fields: Record<string, unknown>, done: string) => Promise<boolean>;
const VOICE_MAX = 1000;
const REST_TEXT = {
  credits: "Paused: your Claude credits ran out. Add credits, then try again.",
  limit: "Paused: your Anthropic monthly spending limit was reached.",
  cap: "Paused until next month: this month's limit is used up.",
};
const aiDoc = () => doc(db, "adminSecrets", "ai");
const usageDoc = () => doc(db, "adminSecrets", "claudeUsage");

// Settings › General › AI writing assistant: what the Write with AI buttons cost this month (one limit and meter with
// the Assistant, functions/aiDeepseek.js) and the owner's house style (admin-only adminSecrets/ai.voice). The Claude key
// at the bottom is only for the inventory app, which asks Claude through this website (functions/stockroomClaude.js).
export function AiWriterCard() {
  const [saved, setSaved] = useState<Record<string, any> | null>(null);
  const [readFailed, setReadFailed] = useState(false);
  const [voice, setVoice] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirm, confirmNode] = useConfirm();
  const { status, loadProblem } = useAssistant();
  const paused = status?.meter.rest === "cap";

  const load = () => {
    setReadFailed(false);
    getDoc(aiDoc())
      .then((snap) => { const data = snap.exists() ? snap.data() || {} : {}; setSaved(data); setVoice(String(data.voice || "")); })
      .catch(() => setReadFailed(true));
  };
  useEffect(() => { load(); void loadAssistant(); }, []);

  const save: Saver = async (fields, done) => {
    setSaving(true);
    try {
      await setDoc(aiDoc(), { ...fields, updatedAt: serverTimestamp() }, { merge: true });
      toast.success(done);
      return true;
    } catch (err: any) {
      toast.error(friendlyError(err, "save the AI settings"));
      return false;
    } finally {
      setSaving(false);
    }
  };
  const keep = (fields: Record<string, any>) => setSaved((before) => ({ ...before, ...fields }));

  const saveVoice = async () => {
    const next = voice.trim().slice(0, VOICE_MAX);
    if (await save({ voice: next }, "House style saved")) { setVoice(next); keep({ voice: next }); }
  };
  const removeOldKeys = async () => {
    if (!(await confirm({ title: "Remove the old AI keys?", message: "The website doesn't use them any more, so nothing stops working. To close them for good, delete them on the OpenRouter and Google AI Studio websites too.", confirmLabel: "Remove them" }))) return;
    if (await save({ geminiKey: deleteField(), openrouterKey: deleteField(), openrouterModel: deleteField(), provider: deleteField(), claudeBackup: deleteField() }, "Old AI keys removed")) keep({ geminiKey: "", openrouterKey: "" });
  };

  return (
    <SectionCard title="AI writing assistant"
      description="Drafts titles, blurbs and photo text. You approve."
      actions={status && <StatusBadge tone={status.off ? "neutral" : paused ? "danger" : "success"}>{status.off ? "Off" : paused ? "Paused" : "On"}</StatusBadge>}>
      {status?.off && <p role="status" className="rp-hint" style={{ margin: "0 0 16px" }}>The website's AI is switched off, so the Write with AI buttons don't work. Switch it on in Overview › Assistant.</p>}
      <div className="aw-board">
      {status ? <Spending key={status.meter.capDollars} /> : (
        <p role={loadProblem ? "alert" : "status"} className="rp-hint" style={{ margin: 0, ...(loadProblem ? { color: "var(--os-text-bad)" } : {}) }}>
          {loadProblem || "Reading this month's cost…"} {loadProblem && <GhostButton onClick={() => void loadAssistant()}>Try again</GhostButton>}
        </p>
      )}

      <div className="aw-voice">
        <TextArea label="House style (optional)" rows={5} maxLength={VOICE_MAX} value={voice}
          placeholder="e.g. Warm and plain-spoken. Canadian spelling. Mention that our books are risograph-printed in Toronto when it's true."
          hint={`Guidance the AI follows for every draft. ${voice.length}/${VOICE_MAX} characters.`}
          onChange={(e) => setVoice(e.target.value)} />
        <div style={{ marginTop: 8 }}>
          <SecondaryButton disabled={saving || !saved || voice.trim() === String(saved.voice || "")} onClick={saveVoice}>Save house style</SecondaryButton>
        </div>
      </div>
      </div>
      <p className="aw-private"><ShieldCheck size={18} aria-hidden="true" /> <span>Only public catalog facts go out, never customers, orders or costs. It runs on DeepSeek inside your own Google account, so there is no key to add.</span></p>
      {readFailed && (
        <p role="alert" className="rp-hint" style={{ margin: "12px 0 0", color: "var(--os-text-bad)" }}>
          Couldn't read your saved AI settings. <GhostButton onClick={load}>Try again</GhostButton>
        </p>
      )}

      {saved && (saved.geminiKey || saved.openrouterKey) && (
        <p className="rp-hint" style={{ margin: "20px 0 0" }}>
          Your old {[saved.openrouterKey && "OpenRouter", saved.geminiKey && "Google Gemini"].filter(Boolean).join(" and ")} {saved.geminiKey && saved.openrouterKey ? "keys are" : "key is"} still saved but no longer used. <GhostButton disabled={saving} onClick={removeOldKeys}>Remove</GhostButton>
        </p>
      )}
      {saved && (
        <div style={{ marginTop: 20 }}>
          <HowTo summary="Claude, for the inventory app only">
            <InventoryClaude saved={saved} saving={saving} save={save} keep={keep} />
          </HowTo>
        </div>
      )}
      {confirmNode}
    </SectionCard>
  );
}

/** Ten blocks, each a tenth of the limit. */
function SpendBar({ share }: { share: number }) {
  return <span className="aw-bar" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ "--fill": `${Math.round(Math.min(1, Math.max(0, share * 10 - i)) * 100)}%` } as CSSProperties} />)}</span>;
}

/** This month's cost and its limit: the same figures as the Assistant's settings. */
function Spending() {
  const { meter } = useAssistant().status!;
  const [draft, setDraft] = useState(String(meter.capDollars));
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const wanted = Number(draft);
  const save = async () => {
    if (!Number.isInteger(wanted) || wanted < 1 || wanted > 100) { setProblem("Choose a whole number of dollars from 1 to 100."); return; }
    setSaving(true);
    const failed = await saveLimit(wanted);
    setSaving(false);
    setProblem(failed);
    if (!failed) toast.success(`The AI stops at $${wanted} a month`);
  };
  return (
    <div className="aw-spend" data-paused={meter.rest || undefined}>
      <div>
        <span className="aw-spend-label">Spent this month</span>
        <p className="aw-spend-sum"><strong>{usd(meter.spentMicros)}</strong> of ${meter.capDollars}</p>
        <SpendBar share={meter.spentMicros / (meter.capDollars * 1e6)} />
        {meter.rest && <p className="rp-hint" style={{ margin: "10px 0 0" }}>Paused until next month: this month's limit is used up. Raise it to keep going.</p>}
      </div>
      <form noValidate onSubmit={(e) => { e.preventDefault(); if (!saving) void save(); }}>
        <TextField label="Stop each month at (US dollars)" type="number" inputMode="numeric" min={1} max={100} step={1} value={draft} error={problem || undefined}
          hint="The Assistant shares this limit. It goes on your Google bill."
          onChange={(e) => { setDraft(e.target.value); setProblem(""); }} />
        <div style={{ marginTop: 8 }}>
          <SecondaryButton type="submit" disabled={saving || draft === String(meter.capDollars)}>{saving ? "Saving…" : "Save limit"}</SecondaryButton>
        </div>
      </form>
    </div>
  );
}

/** The Claude key, model, limit and pause the inventory app uses. The website itself never asks Claude. */
function InventoryClaude({ saved, saving, save, keep }: { saved: Record<string, any>; saving: boolean; save: Saver; keep: (fields: Record<string, any>) => void }) {
  const [draft, setDraft] = useState("");
  const [usage, setUsage] = useState<any>(null);
  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState<Check>(null);
  const [confirm, confirmNode] = useConfirm();
  const stored = Boolean(saved.claudeKey);
  const cleaned = draft.trim();
  const error = claudeKeyProblem(cleaned);
  const choice: ClaudeChoice = saved.claudeModel === "best" ? "best" : "quick";
  const cap = saved.claudeCap != null && saved.claudeCap !== "" && CLAUDE_CAPS.includes(Number(saved.claudeCap)) ? Number(saved.claudeCap) : DEFAULT_CLAUDE_CAP;
  const meter = claudeMeter(usage, cap);

  const loadUsage = () => getDoc(usageDoc()).then((snap) => setUsage(snap.exists() ? snap.data() || {} : {})).catch(() => setUsage({}));
  useEffect(() => { void loadUsage(); }, []);

  const verify = async () => {
    setChecking(true);
    setCheck(null);
    setCheck(await checkClaude());
    await loadUsage();
    setChecking(false);
  };
  const saveKey = async () => {
    if (!(await save({ claudeKey: cleaned }, "Claude key saved"))) return;
    keep({ claudeKey: "saved" });
    setDraft("");
    await verify();
  };
  const remove = async () => {
    if (!(await confirm({ title: "Remove the Claude key?", message: "The inventory app stops using Claude and keeps working with DeepSeek. Nothing on the website changes.", confirmLabel: "Remove key" }))) return;
    if (await save({ claudeKey: deleteField() }, "Claude key removed")) { keep({ claudeKey: "" }); setCheck(null); }
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <p className="rp-hint" style={{ margin: 0 }}>The website doesn't use Claude. This key is for the inventory app, when Use Claude is switched on there.</p>
      {stored && (
        <>
          <div role="status" className="aw-claude">
            <span className="aw-spend-label">Spent this month {meter.rest && <StatusBadge tone="danger">Paused</StatusBadge>}</span>
            {usage === null ? <p style={{ margin: 0 }}>Reading this month's cost…</p> : <p className="aw-spend-sum"><strong>{usd(meter.spentMicros)}</strong>{cap > 0 ? ` of $${cap}` : ""}</p>}
            {usage !== null && cap > 0 && <SpendBar share={meter.spentMicros / (cap * 1e6)} />}
          </div>
          {meter.rest && (
            <div role="alert" className="rp-hint" style={{ margin: 0, color: "var(--os-text-bad)", display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ flex: "1 1 240px" }}>{REST_TEXT[meter.rest]}</span>
              {meter.rest !== "cap" && <SecondaryButton disabled={checking} onClick={verify}>{checking ? "Trying…" : "Try again"}</SecondaryButton>}
            </div>
          )}
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
            <SelectField label="Claude model" value={choice} disabled={saving}
              onChange={async (e) => { const next = e.target.value; if (await save({ claudeModel: next }, next === "best" ? "Claude uses Best writing" : "Claude uses Quick")) keep({ claudeModel: next }); }}>
              <option value="quick">Quick (cheapest)</option>
              <option value="best">Best writing</option>
            </SelectField>
            <SelectField label="Claude's monthly limit" value={String(cap)} disabled={saving}
              onChange={async (e) => { const next = Number(e.target.value); if (await save({ claudeCap: next }, next ? `Claude stops at $${next} a month` : "No monthly limit. Your credits still cap it")) keep({ claudeCap: next }); }}>
              {CLAUDE_CAPS.map((c) => <option key={c} value={String(c)}>{c ? `$${c} a month` : "No limit (credits still cap it)"}</option>)}
            </SelectField>
          </div>
        </>
      )}
      <TextField label="Claude API key" type="password" value={draft} autoComplete="off"
        placeholder={stored ? "Stored. Enter a new key to replace it" : "sk-ant-…"}
        hint={stored ? "A key is stored. It is never shown here." : "Made at console.anthropic.com, under API keys. Keep Auto reload off there, so you never pay more than you bought."}
        error={error || undefined}
        onChange={(e) => setDraft(e.target.value)} />
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <PrimaryButton disabled={!cleaned || Boolean(error) || saving} onClick={saveKey}>{saving ? "Saving…" : "Save key"}</PrimaryButton>
        {stored && <SecondaryButton disabled={checking || saving} onClick={verify}>{checking ? "Checking…" : "Check key"}</SecondaryButton>}
        {stored && <GhostButton disabled={saving} onClick={remove}>Remove</GhostButton>}
      </div>
      {check && (
        <p role="status" className="rp-note" data-tone={check.ok ? "success" : "danger"} style={{ margin: 0 }}>
          <Glyph k={check.ok ? "✓" : "✕"} /> {check.message}
        </p>
      )}
      {confirmNode}
    </div>
  );
}
