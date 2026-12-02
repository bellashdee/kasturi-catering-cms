"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { setEntryAutoCountNo, type TagSource } from "@/lib/finance/eventTagActions";

/** The AutoCount Invoice No. of one petty cash spending / claim: type (or pick an event's number) and Save; the event it belongs to is shown. */
export function AutoCountTagCell({ source, id, value, eventName }: { source: TagSource; id: string; value: string | null; eventName: string | null }) {
  const router = useRouter();
  const [text, setText] = useState(value ?? "");
  const [saved, setSaved] = useState({ no: value ?? "", event: eventName });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = text.trim() !== saved.no;

  async function save() {
    setBusy(true);
    setError(null);
    const res = await setEntryAutoCountNo({ source, id, autoCountNo: text });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setText(res.autoCountNo ?? "");
    setSaved({ no: res.autoCountNo ?? "", event: res.eventName });
    router.refresh();
  }

  return (
    <div className="flex min-w-[14rem] flex-col gap-1">
      <div className="flex items-center gap-1.5">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && changed) void save(); }}
          list="event-autocount-nos"
          placeholder="e.g. I-SSC2612/003"
          className="h-8 w-40 rounded-lg border border-border-strong bg-surface px-2 text-[12.5px]"
        />
        <button type="button" disabled={!changed || busy} onClick={() => void save()} className="h-8 rounded-lg bg-primary px-2.5 text-[12px] font-bold text-white disabled:opacity-40">
          {busy ? "…" : "Save"}
        </button>
      </div>
      {saved.no && !changed && (
        saved.event ? <span className="text-[11.5px] font-semibold text-success">✓ {saved.event}</span> : <span className="text-[11.5px] text-warning">No event has this AutoCount no. yet</span>
      )}
      {error && <span role="alert" className="text-[11.5px] text-danger">{error}</span>}
    </div>
  );
}
