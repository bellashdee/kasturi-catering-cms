"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { printDocument } from "@/lib/documents/printDocument";
import { issuePaymentVoucher } from "@/lib/finance/voucherActions";
import { errorMessage } from "@/lib/actionResult";

/**
 * "Issue PV" / "Print PV" for a rental, supplier or utilities payment. The payer (Madam Penny Chan) chooses the PV date; the first time
 * the payment gets its Payment Voucher number (PV-YYYYMM-001 ... for the month of that date), then the voucher opens as an A4 PDF ready
 * to print. Pressing again prints the same voucher (the date can be corrected).
 */
export function PaymentVoucherButton({ paymentId, voucherNumber, voucherDate, size = "md" }: { paymentId: string; voucherNumber?: string | null; voucherDate?: string | null; size?: "sm" | "md" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(voucherDate ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const issued = !!voucherNumber?.trim();

  async function run() {
    if (!date) {
      setError("Choose the payment voucher date.");
      return;
    }
    // the window is opened by the click itself so that a pop-up blocker lets it through
    const target = window.open("", "_blank");
    setBusy(true);
    setError(null);
    try {
      const res = await issuePaymentVoucher(paymentId, date);
      if (!res.ok) {
        target?.close();
        setError(res.error);
        return;
      }
      printDocument(res.document, target);
      setOpen(false);
      router.refresh();
    } catch (err) {
      target?.close();
      setError(errorMessage(err, "Could not issue the payment voucher."));
    } finally {
      setBusy(false);
    }
  }

  const cls =
    size === "sm"
      ? "rounded-md border border-primary bg-white px-2.5 py-1 text-[12px] font-semibold text-primary hover:bg-primary hover:text-white disabled:opacity-50"
      : "h-9 rounded-lg bg-primary px-3.5 text-[13px] font-semibold text-white hover:opacity-90 disabled:opacity-50 print:hidden";

  return (
    <span className="relative inline-flex flex-col gap-1">
      <button type="button" onClick={() => { setOpen((o) => !o); setError(null); }} className={cls}>
        {issued ? (size === "sm" ? `PV ${voucherNumber}` : `Print PV (${voucherNumber})`) : size === "sm" ? "Issue PV" : "Issue Payment Voucher"}
      </button>
      {open && (
        <span className={`${size === "sm" ? "" : "absolute right-0 top-full z-20 mt-1 shadow-lg"} flex w-64 flex-col gap-2 rounded-xl border border-border bg-surface p-3 text-left`}>
          <label className="text-[11px] font-bold uppercase tracking-wide text-text-muted">Payment voucher date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 rounded-lg border border-border-strong bg-surface px-2 text-[13px]" />
          <span className="text-[11.5px] text-text-muted">Set by the payer (Madam Penny Chan).</span>
          <span className="flex gap-2">
            <button type="button" disabled={busy || !date} onClick={() => void run()} className="h-8 flex-1 rounded-lg bg-primary px-3 text-[12.5px] font-semibold text-white disabled:opacity-50">
              {busy ? "Preparing…" : issued ? "Print PV" : "Issue & Print PV"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="h-8 rounded-lg border border-border-strong px-3 text-[12.5px] font-semibold text-text">
              Cancel
            </button>
          </span>
          {error && <span role="alert" className="text-[12px] text-danger">{error}</span>}
        </span>
      )}
    </span>
  );
}
