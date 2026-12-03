"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { uploadDocument, fileTypeFromMime } from "@/lib/documents/upload";
import { createSource } from "@/lib/opsDocs/actions";
import type { ExtractionNotes } from "@/lib/opsDocs/db";
import { BTN_PRIMARY, INPUT } from "./ui";

const ACCEPT = ["application/pdf", ".pdf", "image/*", ".xlsx", ".xls", ".csv", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".doc", ".docx"].join(",");

type Item = { name: string; state: "working" | "done" | "duplicate" | "failed"; step: string; id?: string; note?: string };

type ExtractReply = {
  configured?: boolean;
  message?: string;
  extracted?: Record<string, unknown>;
  report?: { legibility?: string; issues?: string[]; validation?: { name: string; ok: boolean; detail: string }[]; model?: string | null };
  error?: string;
  reason?: string;
  recovery?: string;
};

/** Upload once: the file is saved, read by the AI reader (OCR for scans and photos), and filed as an editable document for review. */
export function AutoCountUpload({ companies, defaultCompanyId }: { companies: { id: string; name: string }[]; defaultCompanyId: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement | null>(null);
  const [companyId, setCompanyId] = useState(defaultCompanyId ?? (companies.length === 1 ? companies[0].id : ""));
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const patch = (i: number, p: Partial<Item>) => setItems((cur) => cur.map((x, k) => (k === i ? { ...x, ...p } : x)));

  async function run(files: File[]) {
    if (!companyId) {
      setError("Choose which company issued the document first.");
      return;
    }
    setError(null);
    setBusy(true);
    setItems(files.map((f) => ({ name: f.name, state: "working", step: "Waiting…" })));
    let last: string | null = null;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        if (file.size > 25 * 1024 * 1024) throw new Error("The file is bigger than 25 MB.");
        patch(i, { step: "Uploading…" });
        const doc = await uploadDocument({ companyId, module: "doc_source", fileType: fileTypeFromMime(file), file });
        patch(i, { step: "Reading the document…" });
        let extracted: Record<string, unknown> | null = null;
        let notes: ExtractionNotes = { read: false };
        try {
          const res = await fetch("/api/extract-document", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ documentId: doc.id, kind: "autocount_order" }) });
          const body = (await res.json().catch(() => ({}))) as ExtractReply;
          if (res.ok && body.configured !== false && body.extracted) {
            extracted = body.extracted;
            notes = { read: true, model: body.report?.model ?? null, legibility: body.report?.legibility ?? null, issues: body.report?.issues ?? [], checks: body.report?.validation ?? [] };
          } else {
            notes = { read: false, message: body.message || [body.reason || body.error, body.recovery].filter(Boolean).join(" ") || "The document could not be read." };
          }
        } catch {
          notes = { read: false, message: "The reader could not be reached. Fill in the details by hand." };
        }
        patch(i, { step: "Filing…" });
        const res = await createSource({ documentId: doc.id, companyId, extracted, notes });
        if (!res.ok) throw new Error(res.error);
        last = res.id;
        patch(i, res.duplicate ? { state: "duplicate", id: res.id, step: "Already uploaded" } : { state: "done", id: res.id, step: notes.read ? "Ready to review" : "Not read — fill in by hand", note: notes.read ? undefined : (notes.message ?? undefined) });
      } catch (err) {
        patch(i, { state: "failed", step: err instanceof Error ? err.message : "Could not upload this file." });
      }
    }
    setBusy(false);
    if (input.current) input.current.value = "";
    if (files.length === 1 && last) router.push(`/catering/documents/source/${last}`);
    else router.refresh();
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-text-secondary">
          Company that issued the document
          <select value={companyId} onChange={(e) => setCompanyId(e.target.value)} disabled={busy} className={`${INPUT} w-64`}>
            <option value="">Choose a company…</option>
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className={`${BTN_PRIMARY} cursor-pointer ${busy ? "pointer-events-none opacity-60" : ""}`}>
          {busy ? "Working…" : "Upload AutoCount quotation / invoice"}
          <input ref={input} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => { const f = Array.from(e.target.files ?? []); if (f.length) void run(f); }} />
        </label>
      </div>
      <div className="text-[12px] text-text-muted">PDF, scanned PDF, photo / screenshot (JPG, PNG), Excel or Word. The system reads it and fills in what is printed. Anything not on the document is left empty for you to complete: nothing is guessed.</div>
      {error && <div role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-[13px] text-danger">{error}</div>}
      {items.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-[13px]">
          {items.map((it, i) => (
            <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-alt px-3 py-2">
              <span className="min-w-0 truncate font-semibold text-text">{it.name}</span>
              <span className={it.state === "failed" ? "text-danger" : it.state === "duplicate" ? "text-warning" : "text-text-secondary"}>
                {it.step}
                {it.id && <Link href={`/catering/documents/source/${it.id}`} className="ml-3 font-semibold text-primary hover:underline">Open</Link>}
              </span>
              {it.note && <span className="basis-full text-[12px] text-text-muted">{it.note}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
