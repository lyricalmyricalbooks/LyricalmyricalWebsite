// "A different photo on phones", under the photo of a section or one of its blocks. The phone's photo is kept beside the one
// it stands in for (mediaRef.ts › phonePhoto); without one, phones show the same photo as before.
import { useRef, useState } from "react";
import { ImageUp, Images, Smartphone, X } from "lucide-react";
import { mediaKey, phoneKey } from "../../features/site/mediaRef";
import { pickPatch } from "./mediaLibrary";
import { uploadIntoField, useMediaPicker } from "./mediaPicker";
import { uploadErrorMessage } from "./mediaUpload";

export function PhonePhotoField({ fieldKey, record, onPatch, uploadFile, onChosen }: {
  fieldKey: string; record: any; onPatch: (patch: Record<string, any>) => void; uploadFile?: (file: File) => Promise<string>; onChosen?: () => void;
}) {
  const key = phoneKey(fieldKey), photo: string = record?.[key] || "", media = useMediaPicker();
  const file = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const x = record?.[`${key}__focalX`] ?? 50, y = record?.[`${key}__focalY`] ?? 50;
  const attempt = async (work: () => Promise<void>) => { setError(""); setBusy(true); try { await work(); } catch (err) { setError(uploadErrorMessage(err)); } finally { setBusy(false); } };
  const place = (nx: number, ny: number) => { const at = (v: number) => Math.round(Math.max(0, Math.min(100, v))); onPatch({ [`${key}__focalX`]: at(nx), [`${key}__focalY`]: at(ny) }); };
  if (!photo && !open) return <button type="button" className="studio-link-button studio-phone-photo-add" data-phone-photo={fieldKey} onClick={() => setOpen(true)}><Smartphone size={14} aria-hidden="true" /> A different photo on phones</button>;
  return <section className="studio-phone-photo" data-phone-photo={fieldKey} aria-label="Photo on phones">
    <h4><Smartphone size={14} aria-hidden="true" /> On phones</h4>
    <div className="studio-phone-photo-row">
      {photo ? <button type="button" className="studio-phone-photo-frame" aria-label="Choose what stays in view on phones" title="Click the part of the photo that must stay in view"
        onClick={e => { const r = e.currentTarget.getBoundingClientRect(); if (e.detail) place((e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100); }}
        onKeyDown={e => { const step = ({ ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] } as Record<string, [number, number]>)[e.key]; if (step) { e.preventDefault(); place(x + step[0], y + step[1]); } }}>
        <img src={photo} alt="" /><i aria-hidden="true" style={{ left: `${x}%`, top: `${y}%` }} />
      </button> : <span className="studio-phone-photo-frame" data-empty aria-hidden="true"><Smartphone size={22} /></span>}
      <div>
        <p className="studio-hint">{photo ? "Click the photo where it must stay in view." : "Phones show the photo above until you pick another. A tall photo fits best."}</p>
        {media && <button type="button" className="studio-link-button" disabled={busy} onClick={() => void attempt(async () => { const item = await media.choose("Choose the photo for phones"); if (item) { onPatch(pickPatch(key, item, record)); onChosen?.(); } })}><Images size={14} aria-hidden="true" /> {photo ? "Choose another" : "Choose from library"}</button>}
        <button type="button" className="studio-link-button" disabled={busy} onClick={() => file.current?.click()}><ImageUp size={14} aria-hidden="true" /> {busy ? "One moment…" : "Upload"}</button>
        {photo ? <button type="button" className="studio-link-button" onClick={() => { setOpen(false); onPatch(Object.fromEntries([key, mediaKey(key), `${key}__focalX`, `${key}__focalY`].map(k => [k, undefined]))); }}><X size={14} aria-hidden="true" /> Same photo everywhere</button>
          : <button type="button" className="studio-link-button" onClick={() => setOpen(false)}><X size={14} aria-hidden="true" /> Not now</button>}
      </div>
    </div>
    <input ref={file} type="file" accept="image/*" hidden aria-label="Photo for phones" onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void attempt(async () => { await uploadIntoField(media, f, { fieldKey: key, record, onPatch, onChange: url => onPatch({ [key]: url, [mediaKey(key)]: undefined }), uploadFile }); onChosen?.(); }); }} />
    {error && <p role="alert" className="studio-upload-error">{error}</p>}
  </section>;
}
