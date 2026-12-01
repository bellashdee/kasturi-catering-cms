"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ACTIVE_SALES_AGENTS } from "@/lib/catering/constants";
import { deleteMyPaymentProof, listMyPaymentProofs, requestProofUpload, submitPaymentProof, updateMyPaymentProof, type MyPaymentProof } from "@/lib/finance/paymentProofActions";
import { PAYMENT_METHOD_LABEL, PAYMENT_REMARK_LABEL, PAYMENT_REMARK_OPTIONS, PROOF_ACCEPT, PROOF_MAX_BYTES, PUBLIC_PAYMENT_METHODS } from "@/lib/finance/paymentProof";
import { formatMalaysiaDate, formatPrice, todayInMalaysia } from "@/lib/format";
import { Select } from "@/components/ui/Select";

const inputClass =
  "mt-1.5 h-11 w-full rounded-lg border border-border-strong px-3 text-[15px] outline-none focus:border-primary focus:ring-4 focus:ring-primary/10";
const labelClass = "text-[13px] font-semibold text-text-secondary";

type Kept = { id: string; key: string; at: number };
const keptKey = (slug: string) => `payment-proofs:${slug}`;
/** The edit keys of the proofs this phone sent (kept 120 days); the browser may refuse storage, then the list just stays empty. */
function readKept(slug: string): Kept[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(keptKey(slug)) ?? "[]") as Kept[];
    const since = Date.now() - 120 * 24 * 60 * 60 * 1000;
    return Array.isArray(list) ? list.filter((k) => k && k.id && k.key && k.at > since) : [];
  } catch {
    return [];
  }
}
function writeKept(slug: string, list: Kept[]) {
  try {
    window.localStorage.setItem(keptKey(slug), JSON.stringify(list.slice(-60)));
  } catch {
    // storage not allowed: the proof is still sent, it just can't be changed from this phone later
  }
}

const STATUS_TEXT: Record<MyPaymentProof["status"], { label: string; cls: string }> = {
  pending: { label: "Waiting for the office to check", cls: "bg-warning-bg text-warning" },
  approved: { label: "Approved by the office", cls: "bg-success-bg text-success" },
  rejected: { label: "Rejected by the office", cls: "bg-danger-bg text-danger" },
};

/**
 * The form a sales agent uses (no login) to tell the office that a customer has paid: the payment date, how it was paid (cash /
 * transfer / cheque), the reference or receipt number, the amount, the customer's invoice / order number and whether it is a deposit
 * or the full payment. A photo of the receipt can be attached. The office checks it before anything is recorded.
 */
export function PublicPaymentProofForm({ companySlug }: { companySlug: string }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [salesAgent, setSalesAgent] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [paymentDate, setPaymentDate] = useState(() => todayInMalaysia());
  const [paymentMethod, setPaymentMethod] = useState("");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [remarks, setRemarks] = useState("");
  const [website, setWebsite] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [step, setStep] = useState<"idle" | "uploading" | "saving">("idle");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ invoice: string; matched: boolean; edited?: boolean } | null>(null);
  const [editing, setEditing] = useState<MyPaymentProof | null>(null);
  const [mine, setMine] = useState<MyPaymentProof[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadMine = useCallback(async () => {
    const kept = readKept(companySlug);
    if (kept.length === 0) return setMine([]);
    const r = await listMyPaymentProofs(companySlug, kept.map(({ id, key }) => ({ id, key })));
    if (r.ok) setMine(r.proofs ?? []);
  }, [companySlug]);
  useEffect(() => {
    void loadMine();
  }, [loadMine]);
  const keyOf = (id: string) => readKept(companySlug).find((k) => k.id === id)?.key ?? "";

  function clearFields() {
    setInvoiceNumber("");
    setPaymentMethod("");
    setAmount("");
    setReference("");
    setRemarks("");
    setFile(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  function startEdit(p: MyPaymentProof) {
    setEditing(p);
    setSent(null);
    setError(null);
    setSalesAgent(p.salesAgent);
    setInvoiceNumber(p.invoiceNumber);
    setPaymentDate(p.paymentDate);
    setPaymentMethod(p.paymentMethod);
    setAmount(p.amount !== null ? String(p.amount) : "");
    setReference(p.reference ?? "");
    setRemarks(p.remarks ?? "");
    setFile(null);
    if (fileInput.current) fileInput.current.value = "";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditing(null);
    setError(null);
    clearFields();
    setPaymentDate(todayInMalaysia());
  }

  async function remove(p: MyPaymentProof) {
    if (!window.confirm(`Delete the payment for invoice ${p.invoiceNumber}${p.amount !== null ? ` (${formatPrice(p.amount)})` : ""}? The office will not see it any more.`)) return;
    setBusyId(p.id);
    setError(null);
    const r = await deleteMyPaymentProof(companySlug, p.id, keyOf(p.id));
    setBusyId(null);
    if (!r.ok) {
      setError(r.error ?? "Could not delete.");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (editing?.id === p.id) cancelEdit();
    writeKept(companySlug, readKept(companySlug).filter((k) => k.id !== p.id));
    setMine((list) => list.filter((x) => x.id !== p.id));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (file && file.size > PROOF_MAX_BYTES) {
      setError("The proof file must be smaller than 10 MB.");
      return;
    }
    try {
      let proofPath: string | undefined;
      if (file) {
        setStep("uploading");
        const permission = await requestProofUpload(companySlug, { name: file.name, type: file.type, size: file.size });
        if (!permission.ok || !permission.path || !permission.token) throw new Error(permission.error ?? "Could not prepare the upload.");
        const { error: uploadError } = await createClient().storage.from("documents").uploadToSignedUrl(permission.path, permission.token, file, { contentType: file.type || undefined });
        if (uploadError) throw new Error("The proof could not be uploaded. Check your connection and try again.");
        proofPath = permission.path;
      }

      setStep("saving");
      const details = {
        salesAgent,
        invoiceNumber,
        paymentDate,
        paymentMethod,
        amount: amount ? Number(amount) : undefined,
        reference,
        remarks,
        proofPath,
        proofFilename: file?.name,
        proofMime: file?.type || undefined,
        website,
      };
      if (editing) {
        const result = await updateMyPaymentProof(companySlug, editing.id, keyOf(editing.id), details);
        if (!result.ok) throw new Error(result.error ?? "Something went wrong.");
        setSent({ invoice: invoiceNumber, matched: !!result.matched, edited: true });
        setEditing(null);
        setPaymentDate(todayInMalaysia());
      } else {
        const result = await submitPaymentProof(companySlug, details);
        if (!result.ok) throw new Error(result.error ?? "Something went wrong.");
        if (result.id && result.editKey) writeKept(companySlug, [...readKept(companySlug), { id: result.id, key: result.editKey, at: Date.now() }]);
        setSent({ invoice: invoiceNumber, matched: !!result.matched });
      }
      // keep the sales agent selected so several proofs can be sent one after another
      clearFields();
      void loadMine();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
    setStep("idle");
  }

  const busy = step !== "idle";

  return (
    <>
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {sent && (
        <div className="rounded-lg border border-success/30 bg-success-bg px-3 py-2.5 text-[14px] text-success">
          <span className="font-semibold">{sent.edited ? "Saved." : "Thank you."}</span>{" "}
          {sent.edited ? `The changes for invoice ${sent.invoice} were saved.` : `The payment details for invoice ${sent.invoice} were sent to the office.`}{" "}
          {!sent.matched && "The invoice number was not found in the system, so the office will check it."} {!sent.edited && "If you typed something wrong, press Edit or Delete in the list below."}
        </div>
      )}
      {editing && (
        <div className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2.5 text-[14px] text-text">
          <span className="font-semibold">Editing the payment for invoice {editing.invoiceNumber}.</span> Change what is wrong (the sales agent name too), then press Save changes. Press Cancel to leave it as it was.
        </div>
      )}
      {error && <div className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2.5 text-[14px] text-danger">{error}</div>}

      <div>
        <label className={labelClass} htmlFor="pp-agent">Sales agent *</label>
        <Select id="pp-agent" required value={salesAgent} onChange={(e) => setSalesAgent(e.target.value)} className={inputClass}>
          <option value="">Select your name</option>
          {ACTIVE_SALES_AGENTS.map((a) => <option key={a} value={a}>{a}</option>)}
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="pp-date">Payment date *</label>
          <input id="pp-date" type="date" required max={todayInMalaysia()} value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="pp-method">Payment method *</label>
          <Select id="pp-method" required value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={inputClass}>
            <option value="">Select how the customer paid</option>
            {PUBLIC_PAYMENT_METHODS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="pp-ref">Reference / receipt no. *</label>
          <input id="pp-ref" required maxLength={200} value={reference} onChange={(e) => setReference(e.target.value)} className={inputClass} placeholder="Transfer reference, cheque no. or receipt no." autoComplete="off" />
        </div>
        <div>
          <label className={labelClass} htmlFor="pp-amount">Amount paid (RM) *</label>
          <input id="pp-amount" type="number" required min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="pp-invoice">Customer invoice / order no. *</label>
          <input id="pp-invoice" required maxLength={100} value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} className={inputClass} placeholder="The number on the customer's invoice or order" autoComplete="off" />
        </div>
        <div>
          <label className={labelClass} htmlFor="pp-remarks">Remarks *</label>
          <Select id="pp-remarks" required value={remarks} onChange={(e) => setRemarks(e.target.value)} className={inputClass}>
            <option value="">Partial payment, deposit or full payment</option>
            {PAYMENT_REMARK_OPTIONS.map((r) => <option key={r} value={r}>{PAYMENT_REMARK_LABEL[r] ?? r}</option>)}
          </Select>
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="pp-proof">
          {editing ? `Receipt / proof of payment (optional; ${editing.proofFilename ? `choose a file only to replace ${editing.proofFilename}` : "none was attached"})` : "Receipt / proof of payment (optional, photo or PDF, up to 10 MB)"}
        </label>
        <input
          id="pp-proof"
          ref={fileInput}
          type="file"
          accept={PROOF_ACCEPT}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="mt-1.5 block w-full rounded-lg border border-dashed border-border-strong bg-surface-alt px-3 py-3 text-[14px] text-text file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-[13px] file:font-semibold file:text-white"
        />
        {file && <div className="mt-1 text-[13px] text-text-secondary">{file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</div>}
      </div>

      {/* hidden honeypot field: people never see or fill it */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website</label>
        <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="submit" disabled={busy} className="flex-1 rounded-lg bg-primary px-5 py-3 text-[15px] font-semibold text-white hover:bg-primary-hover disabled:opacity-60">
          {step === "uploading" ? "Uploading the proof..." : step === "saving" ? (editing ? "Saving..." : "Sending...") : editing ? "Save changes" : "Send payment details"}
        </button>
        {editing && (
          <button type="button" onClick={cancelEdit} disabled={busy} className="rounded-lg border border-border-strong bg-surface px-5 py-3 text-[15px] font-semibold text-text disabled:opacity-60">
            Cancel
          </button>
        )}
      </div>
    </form>

    {mine.length > 0 && (
      <div className="mt-6 border-t border-border pt-5">
        <h2 className="text-[16px] font-extrabold text-text">Payment details you sent</h2>
        <p className="mt-0.5 text-[13px] text-text-secondary">Sent from this phone. While the office has not checked a payment yet, you can edit or delete it.</p>
        <div className="mt-3 flex flex-col gap-2.5">
          {mine.map((p) => (
            <div key={p.id} className={`rounded-lg border p-3 text-[14px] ${editing?.id === p.id ? "border-primary bg-primary/5" : "border-border bg-surface-alt"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-text">Invoice {p.invoiceNumber}</span>
                <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${STATUS_TEXT[p.status].cls}`}>{STATUS_TEXT[p.status].label}</span>
              </div>
              <div className="mt-1 text-[13px] text-text-secondary">
                Paid {formatMalaysiaDate(`${p.paymentDate}T12:00:00+08:00`)} · {PAYMENT_METHOD_LABEL[p.paymentMethod] ?? p.paymentMethod}
                {p.amount !== null ? ` · ${formatPrice(p.amount)}` : ""}
                {p.reference ? ` · Ref ${p.reference}` : ""}
                {p.remarks ? ` · ${p.remarks}` : ""}
              </div>
              <div className="text-[12.5px] text-text-muted">Sent by {p.salesAgent} on {formatMalaysiaDate(p.sentAt)}{p.reviewNote ? ` · Office note: ${p.reviewNote}` : ""}</div>
              {p.status === "pending" ? (
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => startEdit(p)} disabled={busy || busyId !== null || editing?.id === p.id} className="h-9 rounded-lg border border-border-strong bg-surface px-4 text-[13.5px] font-semibold text-text disabled:opacity-50">
                    {editing?.id === p.id ? "Editing above" : "Edit"}
                  </button>
                  <button type="button" onClick={() => remove(p)} disabled={busy || busyId !== null} className="h-9 rounded-lg border border-danger/40 bg-surface px-4 text-[13.5px] font-semibold text-danger disabled:opacity-50">
                    {busyId === p.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              ) : (
                <div className="mt-1.5 text-[12.5px] text-text-muted">Already checked by the office. To change it, please contact the office.</div>
              )}
            </div>
          ))}
        </div>
      </div>
    )}
    </>
  );
}
