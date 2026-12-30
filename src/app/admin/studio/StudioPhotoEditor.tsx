import { useEffect, useRef, useState } from "react";
import { ArrowLeft, FlipHorizontal2, RotateCcw, RotateCw } from "lucide-react";
import { PrimaryButton, SecondaryButton } from "../riso/components";
import { uploadErrorMessage } from "./mediaUpload";
import { applyMediaChange, type MediaItem } from "./mediaLibrary";
import { CROP_SHAPES, NO_EDIT, cleanEdit, drawEdit, editedFile, focalAfter, isUnchanged, openForEditing, type PhotoEdit } from "./photoEdit";
import type { MediaLibrary } from "./StudioMedia";

// Studio › Media › a picture › Edit photo (30 December 2026): turn, flip, crop
// and adjust light and colour. Save changes swaps the picture everywhere in the draft (one undoable change, like
// Replace image); Save as a copy adds a new picture and leaves this one as it is.

const SLIDERS: { key: "brightness" | "contrast" | "colour"; label: string }[] = [
  { key: "brightness", label: "Brightness" },
  { key: "contrast", label: "Contrast" },
  { key: "colour", label: "Colour" },
];

export function StudioPhotoEditor({ item, lib, usedInDraft, onBack, onSaved, onDesignChange, say }: {
  item: MediaItem; lib: MediaLibrary; usedInDraft: boolean;
  onBack: () => void; onSaved: (item: MediaItem) => void;
  onDesignChange: (fn: (d: any) => any, label: string) => void;
  say: (kind: "ok" | "err", text: string) => void;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [opening, setOpening] = useState<"opening" | "ready" | "failed">("opening");
  const [openError, setOpenError] = useState("");
  const [edit, setEdit] = useState<PhotoEdit>(NO_EDIT);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const preview = useRef<HTMLDivElement>(null);
  const focal = { x: item.focalX ?? 50, y: item.focalY ?? 50 };

  const open = () => {
    setOpening("opening"); setOpenError("");
    openForEditing(item).then(i => { setImg(i); setOpening("ready"); }, err => { setOpenError(err instanceof Error ? err.message : "The picture couldn't be opened."); setOpening("failed"); });
  };
  useEffect(open, [item.id]);

  // The preview is drawn the same way as the saved file, only smaller.
  useEffect(() => {
    if (!img || !preview.current) return;
    try { preview.current.replaceChildren(drawEdit(img, edit, focal, 720)); }
    catch (err) { setError(err instanceof Error ? err.message : "The preview couldn't be drawn."); }
  }, [img, edit, focal.x, focal.y]);

  const change = (patch: Partial<PhotoEdit>) => setEdit(e => cleanEdit({ ...e, ...patch }));
  const unchanged = isUnchanged(edit);

  const save = async (asCopy: boolean) => {
    if (!img || unchanged) return;
    setBusy(asCopy ? "Saving a copy…" : "Saving…"); setError("");
    try {
      const file = await editedFile(drawEdit(img, edit, focal), item.name);
      const where = focalAfter(item, img.naturalWidth, img.naturalHeight, edit);
      const stamp = new Date().toISOString();
      if (asCopy) {
        const made = await lib.upload(file);
        const copy = { ...made, alt: item.alt, ...where, updatedAt: stamp };
        await lib.save(copy).catch(() => {});
        say("ok", "Edited copy added to your library.");
        onSaved(copy);
      } else {
        const replaced = await lib.upload(file, item);
        const next = { ...replaced, name: item.name, ...where, updatedAt: stamp };
        await lib.save(next).catch(() => {});
        onDesignChange(d => applyMediaChange(d, item, next), "Edit photo");
        say("ok", usedInDraft ? "Photo saved everywhere in your draft. Publish to show shoppers." : "Photo saved.");
        onSaved(next);
      }
    } catch (err) {
      setError(uploadErrorMessage(err));
    } finally { setBusy(""); }
  };

  return (
    <div className="studio-media studio-photo-editor" data-studio-panel="photo-editor">
      <button type="button" className="studio-reset" onClick={onBack} disabled={!!busy}><ArrowLeft size={12} aria-hidden /> Back to the picture</button>
      <h3 className="studio-media-title">Edit photo</h3>
      <div className="studio-photo-preview" data-photo-preview>
        {opening === "opening" && <p role="status" className="studio-hint">Opening the picture…</p>}
        {opening === "failed" && <div role="alert" className="studio-photo-failed">
          <p>{openError}</p>
          <SecondaryButton size="sm" onClick={open}>Try again</SecondaryButton>
        </div>}
        <div ref={preview} role="img" aria-label={`${item.alt || item.name}, with your changes`} hidden={opening !== "ready"} />
      </div>

      <fieldset className="studio-photo-group" disabled={opening !== "ready" || !!busy}>
        <legend>Turn</legend>
        <div className="studio-photo-row">
          <SecondaryButton size="sm" onClick={() => change({ turns: edit.turns + 3 })}><RotateCcw size={14} aria-hidden /> Left</SecondaryButton>
          <SecondaryButton size="sm" onClick={() => change({ turns: edit.turns + 1 })}><RotateCw size={14} aria-hidden /> Right</SecondaryButton>
          <SecondaryButton size="sm" aria-pressed={edit.flip} onClick={() => change({ flip: !edit.flip })}><FlipHorizontal2 size={14} aria-hidden /> Mirror</SecondaryButton>
        </div>
      </fieldset>

      <fieldset className="studio-photo-group" disabled={opening !== "ready" || !!busy}>
        <legend>Crop</legend>
        <div className="studio-photo-shapes" role="radiogroup" aria-label="Crop shape">
          {CROP_SHAPES.map(s => <button key={s.id} type="button" role="radio" aria-checked={edit.shape === s.id} data-crop-shape={s.id}
            onClick={() => change({ shape: s.id })}>{s.label}</button>)}
        </div>
        {edit.shape === "other" && <div className="studio-photo-row studio-photo-ratio">
          <label>Width <input className="rp-input" type="number" min={1} max={100} value={edit.ratioW} onChange={e => change({ ratioW: Number(e.target.value) })} /></label>
          <span aria-hidden>:</span>
          <label>Height <input className="rp-input" type="number" min={1} max={100} value={edit.ratioH} onChange={e => change({ ratioH: Number(e.target.value) })} /></label>
        </div>}
        {edit.shape !== "original" && <p className="studio-hint">The crop keeps the picture's focal point in view.</p>}
      </fieldset>

      <fieldset className="studio-photo-group" disabled={opening !== "ready" || !!busy}>
        <legend>Light and colour</legend>
        {SLIDERS.map(s => <label key={s.key} className="studio-photo-slider">
          <span>{s.label}</span>
          <input type="range" min={-50} max={50} step={1} value={edit[s.key]} data-photo-slider={s.key}
            onChange={e => change({ [s.key]: Number(e.target.value) } as Partial<PhotoEdit>)} />
          <output>{edit[s.key] > 0 ? `+${edit[s.key]}` : edit[s.key]}</output>
        </label>)}
      </fieldset>

      <div className="studio-media-actions">
        <PrimaryButton disabled={unchanged || !!busy || opening !== "ready"} data-photo-save onClick={() => void save(false)}>Save changes</PrimaryButton>
        <SecondaryButton disabled={unchanged || !!busy || opening !== "ready"} data-photo-copy onClick={() => void save(true)}>Save as a copy</SecondaryButton>
        <SecondaryButton disabled={unchanged || !!busy} onClick={() => setEdit(NO_EDIT)}>Start over</SecondaryButton>
      </div>
      <p className="studio-hint">{usedInDraft ? "Save changes updates this picture everywhere in your draft. " : ""}Save as a copy keeps the original as it is.</p>
      {busy && <p role="status" className="studio-hint">{busy}</p>}
      {error && <p role="alert" className="studio-upload-error">{error}</p>}
    </div>
  );
}
