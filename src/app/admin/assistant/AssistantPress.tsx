import { useId, useState } from "react";
import { Check, Upload } from "lucide-react";
import type { Change } from "./assistantApi";
import { answerChange, pressChange, useAssistant } from "./assistantStore";
import { postagePrices, type PostagePrice } from "./presses";
import { plainError } from "../plainError";

/** What a file button takes, and how it asks for it. */
const TAKES = {
  image: { accept: "image/*", ask: "Choose a photo" },
  video: { accept: "video/*", ask: "Choose a video" },
  ebook: { accept: ".pdf,.epub,.mp3,.m4a,.zip", ask: "Choose the file" },
};
const sizeOf = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** What can't be undone: the words that can still be changed, what to know, and one button that says exactly what it does. */
export function PressAnswer({ change, small }: { change: Change; /** Inside a bigger plan. */ small?: boolean }) {
  const { working, problems, brought, status } = useAssistant();
  const press = change.press!;
  const [words, setWords] = useState(press.edit?.value ?? "");
  const [prices, setPrices] = useState<PostagePrice[] | null>(null);
  const [picked, setPicked] = useState("");
  const [looking, setLooking] = useState(false);
  const [trouble, setTrouble] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const id = useId(), takes = press.choose === "file" ? TAKES[press.takes || "ebook"] : null, postage = press.choose === "postage";
  const typed = press.edit?.must ? words.trim() === press.edit.must : !press.edit || !!words.trim();
  const busy = !!working[change.id], off = status?.on === false, size = small ? " as-btn-sm" : "";
  const price = prices?.find((p) => p.id === picked);
  const problem = trouble || problems[change.id] || (change.status === "proposed" ? press.problem : "");
  const look = async () => {
    setLooking(true); setTrouble("");
    try {
      const found = await postagePrices(press.orderId!);
      setPrices(found); setPicked(found[0]?.id || "");
      if (!found.length) setTrouble("No carrier gave a price for this parcel. Check its weight and address on the order.");
    } catch (err) { setTrouble(plainError(err, "The prices couldn't be read")); }
    setLooking(false);
  };
  const go = () => { setTrouble(""); void pressChange(change.id, { ...(press.edit ? { words } : {}), ...(price ? { choice: { shipmentId: price.shipmentId, rateId: price.id } } : {}), ...(file ? { file } : {}) }); };

  if (change.status === "pressing" && !busy) return <p className="as-warn">This is being done right now, perhaps in another tab.</p>;
  if (change.status === "done") {
    const got = brought[change.id];
    return got?.text ? <div className="as-brought" role="status"><p>{got.text}</p>{got.link && <a className={`as-btn${size}`} href={got.link.href}>{got.link.label}</a>}</div> : null;
  }
  if (!["proposed", "unsure", "pressing"].includes(change.status)) return null;
  return (
    <>
      {press.edit && (
        <div className="as-form as-press-words">
          <label htmlFor={id}>{press.edit.label}</label>
          {press.edit.must ? <input id={id} type="text" value={words} maxLength={press.edit.max} autoComplete="off" autoCapitalize="characters" spellCheck={false} disabled={busy} onChange={(e) => setWords(e.target.value)} /> : <textarea id={id} value={words} maxLength={press.edit.max} rows={words.length > 240 ? 9 : 5} disabled={busy} onChange={(e) => setWords(e.target.value)} />}
        </div>
      )}
      {takes && (
        <label className="as-pick" data-picked={file ? "" : undefined}>
          <input type="file" className="as-sr" accept={takes.accept} disabled={busy} onChange={(e) => { setFile(e.target.files?.[0] || null); setTrouble(""); }} />
          <span className="as-pick-mark" aria-hidden="true">{file ? <Check size={18} /> : <Upload size={18} />}</span>
          <span><strong>{file ? file.name : takes.ask}</strong><small>{file ? `${sizeOf(file.size)}. Press to choose another.` : "From this computer or phone. Nothing is sent until you press the button."}</small></span>
        </label>
      )}
      {!!prices?.length && (
        <fieldset className="as-prices" disabled={busy}>
          <legend>Pick the postage</legend>
          {prices.map((p) => (
            <label key={p.id}><input type="radio" name={id} checked={picked === p.id} onChange={() => setPicked(p.id)} /><span><strong>{p.name}</strong>{p.when && <small>{p.when}</small>}</span><b>{p.price}</b></label>
          ))}
        </fieldset>
      )}
      {change.status === "unsure"
        ? <p className="as-warn">The connection dropped before the answer came back, so this may have happened already. Look at it first. Pressing again checks the shop before anything is done.</p>
        : change.warn && <p className="as-warn">{price ? "It is bought as soon as you press, and paid from your Shippo account." : change.warn}</p>}
      {problem && <p className="as-problem" role="alert">{problem}</p>}
      <div className="as-answer">
        {postage && !prices?.length
          ? <button type="button" className={`as-btn as-btn-ink${size}`} disabled={looking || off} aria-busy={looking || undefined} onClick={() => void look()}>{looking ? "Asking the carriers…" : press.button}</button>
          : <button type="button" className={`as-btn as-btn-ink${size}`} disabled={busy || off || !typed || (postage && !price) || (!!takes && !file)} aria-busy={busy || undefined} onClick={go}>{busy ? (takes ? "Sending the file…" : "One moment…") : price ? `Buy label · ${price.price}` : press.button}</button>}
        <button type="button" className={`as-btn${size}`} disabled={busy} aria-label={`${change.status === "unsure" ? "Put it away" : "Not now"}: ${change.summary}`} onClick={() => void answerChange("dismiss", change.id)}>{change.status === "unsure" ? "Put it away" : "Not now"}</button>
      </div>
    </>
  );
}
