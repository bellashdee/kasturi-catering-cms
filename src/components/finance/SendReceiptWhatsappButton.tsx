"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { prepareReceiptWhatsapp } from "@/lib/finance/receiptWhatsapp";
import { errorMessage } from "@/lib/actionResult";

/** "Send receipt on WhatsApp": opens WhatsApp to the supplier's PIC with the payment details and the receipt link typed in. */
export function SendReceiptWhatsappButton({ paymentId, sentAt, size = "md" }: { paymentId: string; sentAt?: string | null; size?: "sm" | "md" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    // the window is opened by the click itself so that a pop-up blocker lets it through
    const target = window.open("", "_blank");
    setBusy(true);
    setError(null);
    try {
      const res = await prepareReceiptWhatsapp(paymentId);
      if (!res.ok) {
        target?.close();
        setError(res.error);
        return;
      }
      if (target && !target.closed) target.location.href = res.link;
      else window.open(res.link, "_blank");
      router.refresh();
    } catch (err) {
      target?.close();
      setError(errorMessage(err, "Could not open WhatsApp."));
    } finally {
      setBusy(false);
    }
  }

  const cls =
    size === "sm"
      ? "rounded-md border border-success bg-white px-2.5 py-1 text-[12px] font-semibold text-success hover:bg-success hover:text-white disabled:opacity-50"
      : "h-9 rounded-lg bg-success px-3.5 text-[13px] font-semibold text-white hover:opacity-90 disabled:opacity-50 print:hidden";
  const sentText = sentAt ? new Date(sentAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "Asia/Kuala_Lumpur" }) : null;

  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" disabled={busy} onClick={() => void send()} className={cls}>
        {busy ? "Opening WhatsApp…" : sentText ? `Resend receipt (sent ${sentText})` : "Send receipt on WhatsApp"}
      </button>
      {error && <span role="alert" className="max-w-xs text-[12px] text-danger">{error}</span>}
    </span>
  );
}
