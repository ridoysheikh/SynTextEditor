"use client";
// ─── Cards: the picker and the dialog ─────────────────────────────────────────
// A card is a few named fields (see `core/cards`). The dialog is made from the kind's field list — so a kind you
// add gets its own dialog with no UI code — and shows the card as it will look, live, above the fields.

import { useRef, useState } from "react";
import {
  BadgeInfo, Images, Loader2, MessageSquareQuote, MousePointerClick, PenLine, Trash2, Upload, X,
  LayoutPanelLeft, RectangleHorizontal, LayoutTemplate,
} from "lucide-react";
import { cleanCardData, cleanField, fieldShown, cardProblem, newCardData, type CardData, type CardField, type CardKind } from "../core/cards";
import type { SynTextEditor } from "../SynTextEditor";
import { Button, Field, Modal, overridable } from "./primitives";

const ICONS: Record<string, typeof BadgeInfo> = {
  info: BadgeInfo, "mouse-pointer-click": MousePointerClick, "layout-panel-left": LayoutPanelLeft, "message-square-quote": MessageSquareQuote,
  signature: PenLine, "rectangle-horizontal": RectangleHorizontal,
};
/** A kind's icon: a built-in one by name, an emoji as text, else a generic card. */
export function CardIcon({ kind }: { kind: CardKind }) {
  const Icon = kind.icon ? ICONS[kind.icon] : undefined;
  if (Icon) return <Icon />;
  if (kind.icon && !/^[a-z0-9-]+$/.test(kind.icon)) return <span aria-hidden style={{ fontSize: 14, lineHeight: 1 }}>{kind.icon}</span>;
  return <LayoutTemplate />;
}

function FieldInput({ editor, f, value, onChange, onLibrary, invalid }: { editor: SynTextEditor; f: CardField; value: string; onChange: (v: string) => void; onLibrary: () => void; invalid: boolean }) {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (f.type === "textarea") {
    return <textarea className="se-input" rows={4} maxLength={f.max ?? 2000} placeholder={f.placeholder} value={value} onChange={(e) => onChange(e.target.value)} style={{ resize: "vertical", minHeight: 76 }} />;
  }
  if (f.type === "select") {
    return (
      <div className="se-seg" role="group" aria-label={f.label} style={{ alignSelf: "flex-start", flexWrap: "wrap" }}>
        {(f.options ?? []).map((o) => <button key={o.value} type="button" aria-pressed={(value || f.options?.[0]?.value) === o.value} onClick={() => onChange(o.value)}>{o.label}</button>)}
      </div>
    );
  }
  if (f.type === "switch") {
    return <label className="se-check"><input type="checkbox" checked={value === "1"} onChange={(e) => onChange(e.target.checked ? "1" : "")} />{f.placeholder ?? f.label}</label>;
  }
  if (f.type === "image") {
    const upload = async (picked: File) => {
      setBusy(true); setProblem(null);
      try {
        const url = await editor.uploadThumbnail(picked);
        if (url) onChange(url); else setProblem("The picture couldn't be stored");
      } catch (e) { setProblem((e as Error).message); } finally { setBusy(false); }
    };
    return (
      <div className="se-stack" style={{ gap: 6 }}>
        <div className="se-thumb-row">
          <span className="se-thumb" data-empty={value ? undefined : ""}>{value ? <img src={value} alt="" /> : <span>None</span>}</span>
          <div className="se-thumb-actions">
            <Button size="sm" onClick={() => file.current?.click()} disabled={busy}>{busy ? <Loader2 className="se-spin" /> : <Upload />}Upload</Button>
            {editor.storage && <Button size="sm" onClick={onLibrary} disabled={busy}><Images />Library…</Button>}
            {value && <Button size="sm" tone="ghost" onClick={() => onChange("")}><X />Remove</Button>}
          </div>
          <input ref={file} type="file" hidden accept="image/*" onChange={(e) => { const p = e.target.files?.[0]; e.target.value = ""; if (p) void upload(p); }} />
        </div>
        <input className="se-input" placeholder="…or paste a picture address (https://…)" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid} />
        {problem && <p className="se-error" role="alert">{problem}</p>}
      </div>
    );
  }
  return <input className="se-input" type="text" inputMode={f.type === "url" ? "url" : undefined} maxLength={f.max ?? 200} placeholder={f.placeholder ?? (f.type === "url" ? "https://… · mailto: · tel:" : undefined)}
    value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid} />;
}

function CardDialogBase({ editor, card, index, draft, onClose }: { editor: SynTextEditor; card: string; index?: number; draft?: CardData; onClose: () => void }) {
  const kind = editor.cardKinds().find((k) => k.id === card);
  const existing = index !== undefined ? editor.getDoc().blocks[index] : undefined;
  const [data, setData] = useState<CardData>(() => draft ?? (existing?.type === "card" ? { ...existing.data } : kind ? newCardData(kind) : {}));
  if (!kind) return null;
  const set = (key: string, v: string) => setData((d) => ({ ...d, [key]: v }));
  const clean = cleanCardData(kind, data);
  const problem = cardProblem(kind, clean);
  const bad = (f: CardField) => !!data[f.key]?.trim() && cleanField(f, data[f.key]) === undefined;
  const invalid = kind.fields.some((f) => fieldShown(f, clean) && bad(f));
  const apply = () => {
    if (problem || invalid) return;
    onClose();
    requestAnimationFrame(() => {
      if (index !== undefined) editor.updateCard(index, clean);
      else editor.insertCard(kind.id, clean);
    });
  };
  const remove = () => { onClose(); if (index !== undefined) requestAnimationFrame(() => editor.engine?.removeAtom(index)); };
  const preview = (() => { try { return kind.html(clean, { inline: false }); } catch { return ""; } })();
  return (
    <Modal title={index !== undefined ? `Edit ${kind.label.toLowerCase()}` : `Add ${kind.label.toLowerCase()}`} onClose={onClose} width={640} kind="card" variant={editor.dialogVariant("card")}
      footer={
        <>
          {index !== undefined && <Button tone="danger" onClick={remove}><Trash2 />Remove</Button>}
          <span className="se-tb-spacer" />
          {problem && <span className="se-error" role="alert">{problem}</span>}
          <Button onClick={onClose}>Cancel</Button>
          <Button tone="primary" disabled={!!problem || invalid} onClick={apply}>{index !== undefined ? "Save" : "Add card"}</Button>
        </>
      }>
      <form className="se-modal-body se-stack" onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <div className="se-preview-frame" style={{ padding: 12 }} aria-label="Preview">
          {preview
            ? <div className={`se-content se-surface-preview`} style={{ pointerEvents: "none" }}><div className={`se-blk se-card se-k-${kind.id}`} dangerouslySetInnerHTML={{ __html: preview }} /></div>
            : <p className="se-hint">Fill in the fields to see the card.</p>}
        </div>
        {kind.fields.filter((f) => fieldShown(f, clean)).map((f) => (
          <Field key={f.key} label={f.required ? `${f.label} *` : f.label}>
            <FieldInput editor={editor} f={f} value={data[f.key] ?? ""} onChange={(v) => set(f.key, v)} invalid={bad(f)}
              onLibrary={() => editor.openCardImage({ card: kind.id, index, field: f.key, draft: data })} />
            {f.hint && <span className="se-hint">{f.hint}</span>}
            {bad(f) && <span className="se-error">{f.type === "url" ? "Use a web address, mailto: or tel:" : f.type === "image" ? "Use a picture address that starts with https://" : "That value can't be used"}</span>}
          </Field>
        ))}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
export const CardDialog = overridable("CardDialog", CardDialogBase);
