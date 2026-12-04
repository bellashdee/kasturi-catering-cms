"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";

const buttonClass = "h-9 rounded-lg border border-border-strong bg-surface px-3.5 text-[13px] font-semibold text-text hover:bg-surface-alt disabled:opacity-50";

/**
 * "Export Excel" and "Print" of the Event Summary. The Excel file is made from the page's own list: the company, month, status and search in the address
 * of the page are sent along, so the file has the same rows and the same Total Revenue as the screen.
 */
export function EventSummaryTools() {
  const params = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function excel() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/event-summary/export?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "The Excel file could not be made. Please try again.");
      }
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "Event-Summary.xlsx";
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The Excel file could not be made. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center justify-end gap-2 print:hidden">
      {error && <span className="text-[12.5px] font-medium text-danger">{error}</span>}
      <button type="button" disabled={busy} onClick={() => void excel()} className={buttonClass}>
        {busy ? "Making Excel…" : "Export Excel"}
      </button>
      <button type="button" onClick={() => window.print()} className={buttonClass}>
        Print
      </button>
    </div>
  );
}
