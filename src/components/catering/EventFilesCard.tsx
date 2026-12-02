"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { uploadDocument, fileTypeFromMime } from "@/lib/documents/upload";
import { attachEventFile, removeEventFile } from "@/lib/catering/eventFileActions";
import { EVENT_FILE_KINDS, EVENT_FILE_LABEL, type EventFile, type EventFileKind } from "@/lib/catering/eventFiles";
import { DocumentViewLink } from "@/components/shared/DocumentViewLink";
import { formatMalaysiaDateTime } from "@/lib/format";

// PDF and Word first (the file types and their names, so the picker of a phone also lets Word files through), then photos and Excel
const ACCEPT = [
  "application/pdf",
  ".pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".doc",
  ".docx",
  "image/*",
  ".xlsx",
  ".xls",
].join(",");
const HINT: Record<EventFileKind, string> = {
  catering_invoice: "The customer invoice of this event (AutoCount PDF, photo or scan).",
  catering_beo: "The Banquet Event Order: the final arrangement for the kitchen, service and logistics.",
};

/** Invoice & BEO of an event: anyone who can open the event can view or download them; anyone working on it can upload. */
export function EventFilesCard({ eventId, companyId, files, canRemoveAll }: { eventId: string; companyId: string; files: EventFile[]; canRemoveAll: boolean }) {
  const router = useRouter();
  const inputs = useRef<Partial<Record<EventFileKind, HTMLInputElement | null>>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(kind: EventFileKind, list: FileList | null) {
    const picked = Array.from(list ?? []);
    if (picked.length === 0) return;
    setError(null);
    setBusy(kind);
    try {
      for (const file of picked) {
        if (file.size > 25 * 1024 * 1024) throw new Error(`${file.name} is bigger than 25 MB.`);
        const doc = await uploadDocument({ companyId, module: kind, fileType: fileTypeFromMime(file), file, skipMarkdown: true });
        const res = await attachEventFile({ eventId, documentId: doc.id, kind });
        if (!res.ok) throw new Error(res.error);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The file could not be uploaded. Try again.");
    } finally {
      setBusy(null);
      const el = inputs.current[kind];
      if (el) el.value = "";
    }
  }

  async function remove(f: EventFile) {
    if (!window.confirm(`Remove ${EVENT_FILE_LABEL[f.kind]} "${f.name}" from this event?`)) return;
    setError(null);
    setBusy(f.id);
    const res = await removeEventFile(f.id);
    setBusy(null);
    if (!res.ok) setError(res.error);
    else router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      {EVENT_FILE_KINDS.map((kind) => {
        const list = files.filter((f) => f.kind === kind);
        return (
          <div key={kind} className="rounded-xl border border-border bg-surface-alt p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[14px] font-bold text-text">{EVENT_FILE_LABEL[kind]} <span className="font-semibold text-text-muted">({list.length})</span></div>
                <div className="text-[12px] text-text-muted">{HINT[kind]} PDF or Word (photo / Excel also accepted).</div>
              </div>
              <label className={`inline-flex h-9 cursor-pointer items-center rounded-lg bg-primary px-3.5 text-[13px] font-semibold text-white ${busy === kind ? "pointer-events-none opacity-60" : ""}`}>
                {busy === kind ? "Uploading…" : `Upload ${EVENT_FILE_LABEL[kind]}`}
                <input ref={(el) => { inputs.current[kind] = el; }} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => void upload(kind, e.target.files)} />
              </label>
            </div>
            {list.length === 0 ? (
              <div className="mt-2 text-[12.5px] text-text-muted">No {EVENT_FILE_LABEL[kind]} uploaded yet.</div>
            ) : (
              <ul className="mt-2 flex flex-col gap-1.5 text-[13px]">
                {list.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2">
                    <span className="min-w-0 truncate text-text">
                      {f.name}
                      <span className="ml-2 text-xs text-text-muted">{`${formatMalaysiaDateTime(f.uploadedAt)} · ${f.uploadedBy}`}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3">
                      <DocumentViewLink documentId={f.id} label="View" className="font-semibold text-primary hover:underline" />
                      <DocumentViewLink documentId={f.id} label="Download" download className="font-semibold text-text-secondary hover:underline" />
                      {(f.mine || canRemoveAll) && (
                        <button type="button" disabled={busy === f.id} onClick={() => void remove(f)} className="font-semibold text-danger hover:underline disabled:opacity-50">
                          {busy === f.id ? "Removing…" : "Remove"}
                        </button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
      {error && <div role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-[13px] text-danger">{error}</div>}
    </div>
  );
}
