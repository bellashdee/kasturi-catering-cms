"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { uploadDocument, fileTypeFromMime } from "@/lib/documents/upload";
import { ANY_DOCUMENT_ACCEPT } from "@/components/shared/FileUploadButton";
import { cancelMarkPaid, deletePaymentMade, removePaymentDocument, setPaymentMadeReceipt, updatePaymentMade } from "@/lib/finance/paymentEditActions";

const btn = "rounded-md border border-border-strong bg-surface px-2.5 py-1 text-[12px] font-semibold text-text hover:bg-surface-alt disabled:opacity-50";
const dangerBtn = "rounded-md border border-danger/40 bg-surface px-2.5 py-1 text-[12px] font-semibold text-danger hover:bg-danger-bg disabled:opacity-50";
const input = "h-8 rounded-lg border border-border-strong bg-surface px-2 text-[12.5px]";

/** "Remove" a document (invoice / agreement, payment proof or voucher) from a payment. */
export function RemovePaymentDocumentButton({ paymentId, kind, label }: { paymentId: string; kind: "invoice" | "proof" | "voucher"; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="mt-1 inline-flex flex-col">
      <button
        type="button"
        disabled={busy}
        className={dangerBtn}
        onClick={async () => {
          if (!window.confirm(`Remove the ${label} from this payment?`)) return;
          setBusy(true);
          const r = await removePaymentDocument(paymentId, kind);
          setBusy(false);
          if (!r.ok) setError(r.error);
          else router.refresh();
        }}
      >
        {busy ? "Removing…" : `Remove ${label}`}
      </button>
      {error && <span className="text-[11.5px] text-danger">{error}</span>}
    </span>
  );
}

/** Undo "Mark as Paid" of a payment paid in one go: back to unpaid. */
export function CancelMarkPaidButton({ paymentId }: { paymentId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        disabled={busy}
        className={dangerBtn}
        onClick={async () => {
          if (!window.confirm("Cancel 'Mark as Paid'? The payment goes back to unpaid (the date and reference are cleared; the proof stays).")) return;
          setBusy(true);
          const r = await cancelMarkPaid(paymentId);
          setBusy(false);
          if (!r.ok) setError(r.error);
          else router.refresh();
        }}
      >
        {busy ? "Cancelling…" : "Cancel Mark as Paid"}
      </button>
      {error && <span className="text-[11.5px] text-danger">{error}</span>}
    </span>
  );
}

/** Edit / delete one payment made, and replace / remove its receipt. */
export function PaymentMadeActions({
  partId,
  companyId,
  amount,
  paidDate,
  reference,
  note,
  hasReceipt,
  maxDate,
}: {
  partId: string;
  companyId: string;
  amount: number;
  paidDate: string;
  reference: string | null;
  note: string | null;
  hasReceipt: boolean;
  maxDate: string;
}) {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ amount: amount.toFixed(2), paidDate, reference: reference ?? "", note: note ?? "" });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(what: string, fn: () => Promise<{ ok: boolean; error?: string }>) {
    setBusy(what);
    setError(null);
    try {
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Could not save.");
      else {
        setEditing(false);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={btn} disabled={!!busy} onClick={() => { setEditing((e) => !e); setError(null); }}>{editing ? "Close" : "Edit"}</button>
        <button type="button" className={btn} disabled={!!busy} onClick={() => file.current?.click()}>{busy === "upload" ? "Uploading…" : hasReceipt ? "Replace receipt" : "Upload receipt"}</button>
        {hasReceipt && (
          <button type="button" className={dangerBtn} disabled={!!busy} onClick={() => { if (window.confirm("Remove the receipt of this payment?")) void run("remove", () => setPaymentMadeReceipt(partId, null)); }}>
            {busy === "remove" ? "Removing…" : "Remove receipt"}
          </button>
        )}
        <button type="button" className={dangerBtn} disabled={!!busy} onClick={() => { if (window.confirm(`Delete this payment of RM ${amount.toFixed(2)} (${paidDate})? The balance comes back.`)) void run("delete", () => deletePaymentMade(partId)); }}>
          {busy === "delete" ? "Deleting…" : "Delete payment"}
        </button>
        <input
          ref={file}
          type="file"
          accept={ANY_DOCUMENT_ACCEPT}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            void run("upload", async () => {
              const doc = await uploadDocument({ companyId, module: "finance", fileType: fileTypeFromMime(f), file: f });
              return setPaymentMadeReceipt(partId, doc.id);
            });
          }}
        />
      </div>
      {editing && (
        <div className="flex flex-wrap items-end gap-2 rounded-lg border border-border bg-surface-alt p-2">
          <label className="flex flex-col text-[11px] font-semibold text-text-secondary">Amount (RM)<input type="number" step="0.01" min="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className={`${input} w-28`} /></label>
          <label className="flex flex-col text-[11px] font-semibold text-text-secondary">Date<input type="date" max={maxDate} value={form.paidDate} onChange={(e) => setForm({ ...form, paidDate: e.target.value })} className={input} /></label>
          <label className="flex flex-col text-[11px] font-semibold text-text-secondary">Reference<input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} className={`${input} w-40`} /></label>
          <label className="flex flex-col text-[11px] font-semibold text-text-secondary">Note<input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className={`${input} w-44`} /></label>
          <button type="button" disabled={!!busy} onClick={() => void run("save", () => updatePaymentMade(partId, { amount: Number(form.amount), paidDate: form.paidDate, reference: form.reference, note: form.note }))} className="h-8 rounded-lg bg-primary px-3 text-[12px] font-bold text-white disabled:opacity-50">
            {busy === "save" ? "Saving…" : "Save"}
          </button>
          <button type="button" disabled={!!busy} onClick={() => { setEditing(false); setForm({ amount: amount.toFixed(2), paidDate, reference: reference ?? "", note: note ?? "" }); }} className={btn}>Cancel</button>
        </div>
      )}
      {error && <span role="alert" className="text-[11.5px] text-danger">{error}</span>}
    </div>
  );
}
