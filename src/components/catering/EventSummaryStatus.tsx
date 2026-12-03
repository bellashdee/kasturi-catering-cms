"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteEvent, updateEventStatus } from "@/lib/catering/actions";
import { EVENT_STATUS_LABEL } from "@/lib/catering/constants";
import { StatusBadge } from "@/components/StatusBadge";

const TONE: Record<string, "success" | "warning" | "danger" | "info" | "neutral"> = {
  confirmed: "success",
  in_production: "info",
  delivered: "info",
  completed: "success",
  cancelled: "danger",
  enquiry: "neutral",
  quoted: "warning",
  date_confirmed: "warning",
  details_pending: "warning",
  ready_for_planning: "info",
};

/**
 * The status of one line of the Event Summary (one AutoCount invoice: one event, or the events billed on the same invoice).
 * Edit → choose → Save (or Cancel); Delete removes the event(s) (only an enquiry, a quotation or a cancelled event can be deleted).
 */
export function EventSummaryStatus({ eventIds, status, label }: { eventIds: string[]; status: string; label: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(status);
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const many = eventIds.length > 1;

  async function save() {
    setBusy("save");
    setError(null);
    try {
      for (const id of eventIds) await updateEventStatus(id, value);
      setEditing(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the status.");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete ${many ? `the ${eventIds.length} events of` : ""} "${label}"? This cannot be undone here. (A confirmed event must be cancelled first.)`)) return;
    setBusy("delete");
    setError(null);
    for (const id of eventIds) {
      const r = await deleteEvent(id);
      if (!r.ok) {
        setError(r.error);
        setBusy(null);
        router.refresh();
        return;
      }
    }
    setBusy(null);
    router.refresh();
  }

  if (!editing) {
    return (
      <div className="flex flex-col items-start gap-1 print:gap-0">
        <StatusBadge tone={TONE[status] ?? "neutral"}>{EVENT_STATUS_LABEL[status] ?? status}{many ? ` (${eventIds.length})` : ""}</StatusBadge>
        <span className="flex gap-1.5 print:hidden">
          <button type="button" onClick={() => { setValue(status); setEditing(true); setError(null); }} className="rounded-md border border-border-strong bg-surface px-2 py-0.5 text-[11.5px] font-semibold text-text hover:bg-surface-alt">Edit</button>
          <button type="button" disabled={!!busy} onClick={() => void remove()} className="rounded-md border border-danger/40 bg-surface px-2 py-0.5 text-[11.5px] font-semibold text-danger hover:bg-danger-bg disabled:opacity-50">
            {busy === "delete" ? "Deleting…" : "Delete"}
          </button>
        </span>
        {error && <span role="alert" className="max-w-[14rem] text-[11px] text-danger">{error}</span>}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1 print:hidden">
      <select value={value} onChange={(e) => setValue(e.target.value)} className="h-8 rounded-lg border border-border-strong bg-surface px-2 text-[12.5px]">
        {Object.entries(EVENT_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      {many && <span className="text-[11px] text-text-muted">Applies to all {eventIds.length} events of this invoice</span>}
      <span className="flex gap-1.5">
        <button type="button" disabled={!!busy || value === status} onClick={() => void save()} className="rounded-md bg-primary px-2.5 py-1 text-[11.5px] font-bold text-white disabled:opacity-40">{busy === "save" ? "Saving…" : "Save"}</button>
        <button type="button" disabled={!!busy} onClick={() => { setEditing(false); setValue(status); setError(null); }} className="rounded-md border border-border-strong bg-surface px-2.5 py-1 text-[11.5px] font-semibold text-text">Cancel</button>
      </span>
      {error && <span role="alert" className="max-w-[14rem] text-[11px] text-danger">{error}</span>}
    </div>
  );
}
