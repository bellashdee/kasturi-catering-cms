"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { setPettyCashEvent } from "@/lib/finance/eventPettyCashActions";
import { DocumentViewLink } from "@/components/shared/DocumentViewLink";

export type PettyCashPick = { id: string; date: string; person: string; description: string; amount: number; documentId: string | null; companyName: string };

const rm = (n: number) => `RM ${n.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dmy = (d: string) => d.split("-").reverse().join("/");

/** Everyone's petty cash spending around the event date: attach one to the event (it then counts as a direct cost), or take it off. */
export function EventPettyCashAttach({ eventId, attached, available }: { eventId: string; attached: PettyCashPick[]; available: PettyCashPick[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? available.filter((p) => `${p.person} ${p.description} ${p.date} ${p.amount}`.toLowerCase().includes(t)) : available;
  }, [q, available]);

  async function run(entryId: string, attach: boolean) {
    setBusy(entryId);
    setError(null);
    const res = await setPettyCashEvent({ entryId, eventId, attach });
    setBusy(null);
    if (!res.ok) setError(res.error);
    else router.refresh();
  }

  const row = (p: PettyCashPick, attach: boolean) => (
    <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[12.5px]">
      <div className="min-w-0">
        <div className="font-semibold text-text">{p.person} · {rm(p.amount)}</div>
        <div className="text-[11.5px] text-text-muted">{dmy(p.date)} · {p.companyName}{p.description ? ` · ${p.description}` : ""}</div>
      </div>
      <span className="flex items-center gap-3">
        {p.documentId && <DocumentViewLink documentId={p.documentId} label="📷 Receipt" className="font-semibold text-primary hover:underline" />}
        <button type="button" disabled={busy === p.id} onClick={() => void run(p.id, attach)} className={attach ? "rounded-lg bg-primary px-3 py-1 text-[12px] font-bold text-white disabled:opacity-50" : "rounded-lg border border-border-strong px-3 py-1 text-[12px] font-semibold text-danger disabled:opacity-50"}>
          {busy === p.id ? "…" : attach ? "Attach" : "Take off"}
        </button>
      </span>
    </li>
  );

  return (
    <div className="flex flex-col gap-3">
      {attached.length > 0 && (
        <div>
          <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-text-muted">Attached to this event ({attached.length})</div>
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface">{attached.map((p) => row(p, false))}</ul>
        </div>
      )}
      <div>
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">Petty cash spending not attached to any event ({available.length})</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, item, amount" className="h-8 w-56 rounded-lg border border-border-strong bg-surface px-2 text-[12.5px]" />
        </div>
        {shown.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface px-3 py-3 text-[12.5px] text-text-muted">No petty cash spending to attach around this event&apos;s date.</div>
        ) : (
          <ul className="max-h-96 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-surface">{shown.map((p) => row(p, true))}</ul>
        )}
      </div>
      {error && <div role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-[12.5px] text-danger">{error}</div>}
    </div>
  );
}
