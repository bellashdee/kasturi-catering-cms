"use client";

import { reserveTab } from "@/lib/openTab";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { approvePaymentProof, deletePaymentProof, getPaymentProofUrl, rejectPaymentProof, updatePaymentProofDetails } from "@/lib/finance/paymentProofActions";
import { PAYMENT_METHOD_LABEL, PAYMENT_REMARK_OPTIONS } from "@/lib/finance/paymentProof";
import { SALES_AGENTS } from "@/lib/catering/constants";
import { formatPrice } from "@/lib/format";
import { Select } from "@/components/ui/Select";
import { PrintProofButton } from "@/components/finance/PrintProofButton";
import type { ProofPrintDetails } from "@/lib/finance/printProof";

export type InvoiceOption = { id: string; label: string; outstanding: number };
/** What the sales agent typed, which the office can correct before approving. */
export type ProofDetails = { salesAgent: string; invoiceNumber: string; paymentDate: string; paymentMethod: string; amount: number | null; reference: string | null; remarks: string | null };

/** One pending proof: look at it, choose / confirm the invoice, the amount and the date, then approve (records the payment) or reject. */
export function PaymentProofReviewRow({
  proofId,
  matchedInvoiceId,
  hasProof = true,
  options,
  defaultAmount,
  defaultDate,
  today,
  printDetails,
  details,
}: {
  proofId: string;
  matchedInvoiceId: string | null;
  hasProof?: boolean;
  options: InvoiceOption[];
  defaultAmount: number | null;
  defaultDate: string;
  today: string;
  printDetails?: ProofPrintDetails;
  details?: ProofDetails;
}) {
  const router = useRouter();
  const [invoiceId, setInvoiceId] = useState(matchedInvoiceId ?? "");
  const chosen = options.find((o) => o.id === invoiceId);
  const [amount, setAmount] = useState(defaultAmount !== null ? String(defaultAmount) : chosen ? String(chosen.outstanding) : "");
  const [date, setDate] = useState(defaultDate);
  const [busy, setBusy] = useState<"view" | "approve" | "reject" | "save" | "delete" | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => ({
    salesAgent: details?.salesAgent ?? "",
    invoiceNumber: details?.invoiceNumber ?? "",
    paymentDate: details?.paymentDate ?? defaultDate,
    paymentMethod: details?.paymentMethod ?? "",
    amount: details?.amount !== null && details?.amount !== undefined ? String(details.amount) : "",
    reference: details?.reference ?? "",
    remarks: details?.remarks ?? "",
  }));
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const [error, setError] = useState<string | null>(null);

  function pickInvoice(id: string) {
    setInvoiceId(id);
    const o = options.find((x) => x.id === id);
    if (o && defaultAmount === null) setAmount(String(o.outstanding));
  }

  async function view() {
    const tab = reserveTab();
    setBusy("view");
    setError(null);
    const r = await getPaymentProofUrl(proofId);
    setBusy(null);
    if (r.ok && r.url) tab.go(r.url);
    else {
      tab.cancel();
      setError(r.error ?? "Could not open the proof file.");
    }
  }

  async function approve() {
    setBusy("approve");
    setError(null);
    const r = await approvePaymentProof(proofId, { customerInvoiceId: invoiceId, amount: Number(amount), paymentDate: date });
    setBusy(null);
    if (!r.ok) setError(r.error ?? "Could not approve.");
    else {
      if (r.note) window.alert(r.note);
      router.refresh();
    }
  }

  function cancelEdit() {
    setEditing(false);
    setError(null);
    setForm({
      salesAgent: details?.salesAgent ?? "",
    invoiceNumber: details?.invoiceNumber ?? "",
      paymentDate: details?.paymentDate ?? defaultDate,
      paymentMethod: details?.paymentMethod ?? "",
      amount: details?.amount !== null && details?.amount !== undefined ? String(details.amount) : "",
      reference: details?.reference ?? "",
      remarks: details?.remarks ?? "",
    });
  }

  async function saveDetails() {
    setBusy("save");
    setError(null);
    const r = await updatePaymentProofDetails(proofId, { ...form, amount: form.amount ? Number(form.amount) : undefined });
    setBusy(null);
    if (!r.ok) return setError(r.error ?? "Could not save.");
    setEditing(false);
    router.refresh();
  }

  async function remove() {
    if (!window.confirm(`Delete this payment proof${details ? ` for invoice ${details.invoiceNumber}` : ""}? Use this when it was sent by mistake. Nothing is recorded as a payment.`)) return;
    setBusy("delete");
    setError(null);
    const r = await deletePaymentProof(proofId);
    setBusy(null);
    if (!r.ok) setError(r.error ?? "Could not delete.");
    else router.refresh();
  }

  async function reject() {
    const note = window.prompt("Reason for rejecting (optional):") ;
    if (note === null) return;
    setBusy("reject");
    setError(null);
    const r = await rejectPaymentProof(proofId, note);
    setBusy(null);
    if (!r.ok) setError(r.error ?? "Could not reject.");
    else router.refresh();
  }

  const field = "h-10 rounded-lg border border-border-strong bg-surface px-2.5 text-[14px] text-text";
  if (editing && details) {
    return (
      <div className="mt-3 flex flex-col gap-3 rounded-lg border border-primary/40 bg-primary/5 p-3">
        <div className="text-[13px] font-bold text-text">Edit what the sales agent sent</div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <label className="text-[12.5px] font-semibold text-text-secondary">Sales agent
            <Select value={form.salesAgent} onChange={set("salesAgent")} className={`${field} mt-1 block w-full`}>
              {[...new Set([...SALES_AGENTS, ...(form.salesAgent ? [form.salesAgent] : [])])].map((a) => <option key={a} value={a}>{a}</option>)}
            </Select>
          </label>
          <label className="text-[12.5px] font-semibold text-text-secondary">Invoice no.
            <input value={form.invoiceNumber} onChange={set("invoiceNumber")} maxLength={100} className={`${field} mt-1 block w-full`} />
          </label>
          <label className="text-[12.5px] font-semibold text-text-secondary">Payment date
            <input type="date" max={today} value={form.paymentDate} onChange={set("paymentDate")} className={`${field} mt-1 block w-full`} />
          </label>
          <label className="text-[12.5px] font-semibold text-text-secondary">Payment method
            <Select value={form.paymentMethod} onChange={set("paymentMethod")} className={`${field} mt-1 block w-full`}>
              {Object.entries(PAYMENT_METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </label>
          <label className="text-[12.5px] font-semibold text-text-secondary">Amount paid (RM)
            <input type="number" min="0.01" step="0.01" value={form.amount} onChange={set("amount")} className={`${field} mt-1 block w-full`} />
          </label>
          <label className="text-[12.5px] font-semibold text-text-secondary">Reference / receipt no.
            <input value={form.reference} onChange={set("reference")} maxLength={200} className={`${field} mt-1 block w-full`} />
          </label>
          <label className="text-[12.5px] font-semibold text-text-secondary">Remarks
            <Select value={form.remarks} onChange={set("remarks")} className={`${field} mt-1 block w-full`}>
              <option value="">—</option>
              {[...new Set([...PAYMENT_REMARK_OPTIONS, ...(form.remarks ? [form.remarks] : [])])].map((r) => <option key={r} value={r}>{r}</option>)}
            </Select>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={saveDetails} disabled={busy !== null || !form.invoiceNumber.trim() || !(Number(form.amount) > 0)} className="h-10 rounded-lg bg-primary px-4 text-[14px] font-semibold text-white disabled:opacity-50">
            {busy === "save" ? "Saving..." : "Save"}
          </button>
          <button type="button" onClick={cancelEdit} disabled={busy !== null} className="h-10 rounded-lg border border-border-strong bg-surface px-4 text-[14px] font-semibold text-text disabled:opacity-60">
            Cancel
          </button>
          {hasProof && (
            <button type="button" onClick={view} disabled={busy !== null} className="h-10 rounded-lg border border-border-strong bg-surface px-4 text-[14px] font-semibold text-text disabled:opacity-60">
              {busy === "view" ? "Opening..." : "View proof"}
            </button>
          )}
          {hasProof && printDetails && <PrintProofButton proofId={proofId} details={printDetails} variant="button" />}
          {error && <span className="text-[13px] font-semibold text-danger">{error}</span>}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3 flex flex-col gap-3 rounded-lg border border-border bg-surface-alt p-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[2fr_1fr_1fr]">
        <div>
          <label className="text-[12.5px] font-semibold text-text-secondary">Customer invoice</label>
          <Select value={invoiceId} onChange={(e) => pickInvoice(e.target.value)} className={`${field} mt-1 block w-full`}>
            <option value="">{matchedInvoiceId ? "—" : "Choose the customer invoice (from the event) this payment is for"}</option>
            {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </Select>
          {chosen && <div className="mt-1 text-[12.5px] text-text-secondary">Still to be paid: <b className="text-text">{formatPrice(chosen.outstanding)}</b></div>}
        </div>
        <div>
          <label className="text-[12.5px] font-semibold text-text-secondary">Amount paid (RM)</label>
          <input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${field} mt-1 block w-full`} />
        </div>
        <div>
          <label className="text-[12.5px] font-semibold text-text-secondary">Payment date</label>
          <input type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className={`${field} mt-1 block w-full`} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {hasProof && (
          <button type="button" onClick={view} disabled={busy !== null} className="h-10 rounded-lg border border-border-strong bg-surface px-4 text-[14px] font-semibold text-text disabled:opacity-60">
            {busy === "view" ? "Opening..." : "View proof"}
          </button>
        )}
        {hasProof && printDetails && <PrintProofButton proofId={proofId} details={printDetails} variant="button" />}
        <button type="button" onClick={approve} disabled={busy !== null || !invoiceId || !(Number(amount) > 0)} className="h-10 rounded-lg bg-primary px-4 text-[14px] font-semibold text-white disabled:opacity-50">
          {busy === "approve" ? "Recording..." : "Approve & record payment"}
        </button>
        <button type="button" onClick={reject} disabled={busy !== null} className="h-10 rounded-lg border border-danger/40 bg-surface px-4 text-[14px] font-semibold text-danger disabled:opacity-60">
          Reject
        </button>
        {details && (
          <button type="button" onClick={() => setEditing(true)} disabled={busy !== null} className="h-10 rounded-lg border border-border-strong bg-surface px-4 text-[14px] font-semibold text-text disabled:opacity-60">
            Edit
          </button>
        )}
        <button type="button" onClick={remove} disabled={busy !== null} className="h-10 rounded-lg border border-danger/40 bg-surface px-4 text-[14px] font-semibold text-danger disabled:opacity-60">
          {busy === "delete" ? "Deleting..." : "Delete"}
        </button>
        {error && <span className="text-[13px] font-semibold text-danger">{error}</span>}
      </div>
    </div>
  );
}
