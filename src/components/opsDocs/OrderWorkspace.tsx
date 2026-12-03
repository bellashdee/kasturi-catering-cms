"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { amendOrder, duplicateOrder, generateDo, restoreVersion, saveOrder, setOrderStatus, syncDeliveryOrder } from "@/lib/opsDocs/actions";
import { orderMissing, withDoDefaults, withEoDefaults } from "@/lib/opsDocs/generate";
import type { DoData, DocKind, DocStatus, EoData, Line, OrderData } from "@/lib/opsDocs/types";
import { AREA, BTN, BTN_DANGER, BTN_PRIMARY, INPUT, LABEL } from "./ui";

type FieldDef = { key: string; label: string; area?: boolean; date?: boolean; wide?: boolean; readOnly?: boolean };

const EO_FIELDS: FieldDef[] = [
  { key: "refNumber", label: "Reference Quotation / Invoice No", readOnly: true },
  { key: "customerName", label: "Customer Name" },
  { key: "customerAddress", label: "Customer Address", area: true, wide: true },
  { key: "eventName", label: "Event Name" },
  { key: "eventDate", label: "Event Date", date: true },
  { key: "eventTime", label: "Event Time" },
  { key: "deliveryTime", label: "Delivery Time" },
  { key: "venue", label: "Venue", area: true, wide: true },
  { key: "contactPerson", label: "Contact Person" },
  { key: "contactPhone", label: "Contact Number" },
  { key: "totalPax", label: "Total Pax" },
  { key: "email", label: "Email" },
  { key: "servingType", label: "Serving Type (e.g. PACK FOOD, BUFFET)" },
  { key: "salesPerson", label: "Sales Person" },
  { key: "bookedBy", label: "Booked By" },
  { key: "mealHeading", label: "Meal Heading (e.g. BREAKFAST MENU)" },
  { key: "foodReadyTime", label: "Food Must Be Ready (time)" },
];
const EO_NOTES: FieldDef[] = [
  { key: "specialInstructions", label: "Special Instructions", area: true, wide: true },
  { key: "cateringNotes", label: "Set Up - CATERING (one line each)", area: true, wide: true },
  { key: "kitchenNotes", label: "Set Up - KITCHEN (one line each)", area: true, wide: true },
  { key: "setupRequirements", label: "Setup Requirements (printed under CATERING)", area: true, wide: true },
  { key: "additionalRemarks", label: "Additional Remarks", area: true, wide: true },
];
const DO_FIELDS: FieldDef[] = [
  { key: "refEoNumber", label: "Reference EO No", readOnly: true },
  { key: "refNumber", label: "Reference Quotation / Invoice No", readOnly: true },
  { key: "customerName", label: "Customer Name" },
  { key: "customerAddress", label: "Customer Address", area: true, wide: true },
  { key: "terms", label: "Terms (e.g. C.O.D.)" },
  { key: "setUpTime", label: "Set Up Time" },
  { key: "eventDate", label: "Event Date", date: true },
  { key: "eventTime", label: "Event Time" },
  { key: "deliveryDate", label: "Delivery Date", date: true },
  { key: "deliveryTime", label: "Delivery Time" },
  { key: "deliveryAddress", label: "Event Location / Delivery Address", area: true, wide: true },
  { key: "contactPerson", label: "Contact Person" },
  { key: "contactPhone", label: "Contact Number" },
];
const DO_NOTES: FieldDef[] = [
  { key: "remarks", label: "Remarks", area: true, wide: true },
  { key: "deliveredBy", label: "Delivered By (name, optional)" },
  { key: "receivedBy", label: "Received By (name, optional)" },
];

export type OrderProps = {
  id: string;
  kind: DocKind;
  status: DocStatus;
  version: number;
  data: OrderData;
  isAdmin: boolean;
  doStale: boolean;
  eoApproved: boolean;
  hasDo: boolean;
  preview: ReactNode;
};

export function OrderWorkspace(p: OrderProps) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const initial = useMemo<OrderData>(() => (p.kind === "eo" ? withEoDefaults(p.data as EoData) : withDoDefaults(p.data as DoData)), [p.kind, p.data]);
  const [data, setData] = useState<OrderData>(initial);
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const approvedState = p.status === "approved" || p.status === "issued";
  const cancelled = p.status === "cancelled";
  const missing = useMemo(() => orderMissing(p.kind, p.data), [p.kind, p.data]);
  const lines: Line[] = p.kind === "eo" ? (data as EoData).menu : (data as DoData).items;
  const lineKey = p.kind === "eo" ? "menu" : "items";

  const setField = (k: string, v: string) => setData((d) => ({ ...d, [k]: v }) as OrderData);
  const setLines = (next: Line[]) => setData((d) => ({ ...d, [lineKey]: next }) as OrderData);
  const setLine = (i: number, k: keyof Line, v: string) => setLines(lines.map((l, n) => (n === i ? { ...l, [k]: v } : l)));

  async function run<T extends { ok: boolean }>(name: string, work: () => Promise<T>, onOk?: (r: T) => void, okText?: string) {
    setBusy(name);
    setMsg(null);
    const r = (await work()) as T & { error?: string };
    setBusy(null);
    if (!r.ok) return setMsg({ ok: false, text: r.error ?? "Something went wrong." });
    if (okText) setMsg({ ok: true, text: okText });
    onOk?.(r);
    router.refresh();
  }

  const stopEditing = () => {
    setEditing(false);
    setData(initial);
    setRemarks("");
  };

  function save() {
    if (approvedState) {
      if (!remarks.trim()) return setMsg({ ok: false, text: "Write the amendment remark (why it is changed)." });
      return run("save", () => amendOrder({ id: p.id, data, remarks, expectedVersion: p.version }), () => stopEditing(), "Amendment saved. The document is now Amended and needs to be approved again.");
    }
    return run("save", () => saveOrder({ id: p.id, data, remarks, expectedVersion: p.version }), (r) => { stopEditing(); setMsg({ ok: true, text: (r as { changed?: number }).changed ? "Draft saved." : "Nothing was changed." }); });
  }

  function status(to: DocStatus, label: string, needReason = false) {
    let reason: string | undefined;
    if (needReason) {
      const r = window.prompt(`${label}: write the reason`);
      if (r === null) return;
      reason = r;
    } else if (!window.confirm(`${label}?`)) return;
    return run(to, () => setOrderStatus({ id: p.id, to, remarks: reason }), undefined, `${label}: done.`);
  }

  const printUrl = `/catering/documents/print/${p.id}`;
  const dl = (f: string) => `/api/ops-documents/${p.id}/export?format=${f}`;

  return (
    <div className="flex flex-col gap-4">
      {missing.length > 0 && !cancelled && (
        <div className="rounded-xl border border-warning/40 bg-warning-bg px-4 py-3 text-[13px] text-warning">
          <b>Missing Information:</b> {missing.join(", ")}. {p.status === "draft" || p.status === "amended" || p.status === "pending_review" ? "Edit the document to complete it; it cannot be approved until then." : ""}
        </div>
      )}
      {p.kind === "do" && p.doStale && !cancelled && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-info/40 bg-info-bg px-4 py-3 text-[13px] text-primary">
          <span>The Event Order has changed since this Delivery Order was made.{p.eoApproved ? "" : " The changes go to the Delivery Order once the Event Order is approved."}</span>
          {p.eoApproved && <button type="button" disabled={busy !== null} className={BTN_PRIMARY} onClick={() => void run("sync", () => syncDeliveryOrder(p.id), undefined, "The Delivery Order was updated from the Event Order.")}>Update from Event Order</button>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 print:hidden">
        {!editing && !cancelled && (
          <button type="button" disabled={busy !== null} onClick={() => { setEditing(true); setMsg(null); }} className={BTN_PRIMARY}>{approvedState ? "Amend Document" : "Edit"}</button>
        )}
        {editing && (
          <>
            <button type="button" disabled={busy !== null} onClick={() => void save()} className={BTN_PRIMARY}>{busy === "save" ? "Saving…" : approvedState ? "Save Amendment" : "Save Draft"}</button>
            <button type="button" disabled={busy !== null} onClick={stopEditing} className={BTN}>Cancel Edit</button>
          </>
        )}
        {!editing && !cancelled && (p.status === "draft" || p.status === "amended") && <button type="button" disabled={busy !== null} className={BTN} onClick={() => void status("pending_review", "Submit for review")}>Submit for Review</button>}
        {!editing && p.status === "pending_review" && <button type="button" disabled={busy !== null} className={BTN} onClick={() => void status("draft", "Send back to draft")}>Return to Draft</button>}
        {!editing && !cancelled && !approvedState && p.isAdmin && <button type="button" disabled={busy !== null || missing.length > 0} title={missing.length ? "Complete the missing information first" : undefined} className={BTN_PRIMARY} onClick={() => void status("approved", "Approve")}>Approve</button>}
        {!editing && p.status === "approved" && p.isAdmin && <button type="button" disabled={busy !== null} className={BTN_PRIMARY} onClick={() => void status("issued", "Mark as Issued")}>Issue</button>}
        {!editing && p.kind === "eo" && !cancelled && !p.hasDo && <button type="button" disabled={busy !== null} className={BTN} onClick={() => void run("do", () => generateDo(p.id), (r) => router.push(`/catering/documents/${(r as unknown as { id: string }).id}`))}>{busy === "do" ? "Making…" : "Make Delivery Order"}</button>}
        {!editing && !cancelled && <button type="button" disabled={busy !== null} className={BTN} onClick={() => void run("dup", () => duplicateOrder(p.id), (r) => router.push(`/catering/documents/${(r as unknown as { id: string }).id}`))}>Duplicate</button>}
        <span className="mx-1 hidden h-6 w-px bg-border sm:block" />
        <a href={`${printUrl}?auto=1`} target="_blank" rel="noreferrer" className={BTN}>Print</a>
        <a href={printUrl} target="_blank" rel="noreferrer" className={BTN}>Preview</a>
        <a href={dl("pdf")} className={BTN}>PDF</a>
        <a href={dl("docx")} className={BTN}>Word (.docx)</a>
        <a href={dl("xlsx")} className={BTN}>Excel (.xlsx)</a>
        <a href="#history" className={BTN}>Version History</a>
        {!editing && !cancelled && (p.isAdmin || !approvedState) && <button type="button" disabled={busy !== null} className={BTN_DANGER} onClick={() => void status("cancelled", "Cancel this document", true)}>Cancel Document</button>}
      </div>

      {msg && <div role="alert" className={`rounded-lg border px-3 py-2 text-[13px] ${msg.ok ? "border-success/30 bg-success-bg text-success" : "border-danger/30 bg-danger-bg text-danger"}`}>{msg.text}</div>}

      {!editing ? (
        p.preview
      ) : (
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4">
          {approvedState && <div className="rounded-lg bg-warning-bg px-3 py-2 text-[13px] text-warning">This document is {p.status}. Your change is recorded as an amendment (before and after), and the document must be approved again.</div>}
          <div className="grid gap-3 md:grid-cols-2">
            {(p.kind === "eo" ? EO_FIELDS : DO_FIELDS).map((f) => (
              <label key={f.key} className={`${LABEL} ${f.wide ? "md:col-span-2" : ""}`}>
                {f.label}
                {f.area ? (
                  <textarea rows={2} value={String((data as unknown as Record<string, string>)[f.key] ?? "")} onChange={(e) => setField(f.key, e.target.value)} className={AREA} />
                ) : (
                  <input type={f.date ? "date" : "text"} value={String((data as unknown as Record<string, string>)[f.key] ?? "")} readOnly={f.readOnly} disabled={f.readOnly} onChange={(e) => setField(f.key, e.target.value)} className={INPUT} />
                )}
              </label>
            ))}
          </div>

          <div>
            <div className="mb-1 text-[13px] font-bold text-text">{p.kind === "eo" ? "Complete Menu Listing" : "Menu / Item Description"}</div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-[13px]">
                <thead><tr className="text-left text-[12px] text-text-secondary"><th className="w-8 pb-1">No</th><th className="pb-1">Description</th><th className="w-20 pb-1">Qty</th><th className="w-20 pb-1">Unit</th><th className="w-48 pb-1">Remarks</th><th className="w-8" /></tr></thead>
                <tbody>
                  {lines.map((l, i) => (
                    <tr key={i} className="align-top">
                      <td className="py-1 pr-1 text-text-muted">{i + 1}</td>
                      <td className="py-1 pr-1"><textarea rows={2} value={l.description} onChange={(e) => setLine(i, "description", e.target.value)} className={AREA} /></td>
                      <td className="py-1 pr-1"><input value={l.quantity} onChange={(e) => setLine(i, "quantity", e.target.value)} className={INPUT} /></td>
                      <td className="py-1 pr-1"><input value={l.unit} onChange={(e) => setLine(i, "unit", e.target.value)} className={INPUT} /></td>
                      <td className="py-1 pr-1"><input value={l.remarks} onChange={(e) => setLine(i, "remarks", e.target.value)} className={INPUT} /></td>
                      <td className="py-1"><button type="button" aria-label={`Remove line ${i + 1}`} onClick={() => setLines(lines.filter((_, n) => n !== i))} className="h-9 px-2 text-danger">✕</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button type="button" className={`${BTN} mt-2`} onClick={() => setLines([...lines, { description: "", quantity: "", unit: "", remarks: "" }])}>+ Add line</button>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {(p.kind === "eo" ? EO_NOTES : DO_NOTES).map((f) => (
              <label key={f.key} className={`${LABEL} ${f.wide ? "md:col-span-2" : ""}`}>
                {f.label}
                {f.area ? (
                  <textarea rows={2} value={String((data as unknown as Record<string, string>)[f.key] ?? "")} onChange={(e) => setField(f.key, e.target.value)} className={AREA} />
                ) : (
                  <input value={String((data as unknown as Record<string, string>)[f.key] ?? "")} onChange={(e) => setField(f.key, e.target.value)} className={INPUT} />
                )}
              </label>
            ))}
          </div>

          <label className={LABEL}>
            {approvedState ? "Amendment Remarks (required)" : "Remarks about this change (optional)"}
            <textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="For example: customer changed 100 pax to 120 pax (confirmed by phone)" className={AREA} />
          </label>
        </div>
      )}
    </div>
  );
}

export type VersionView = { id: string; versionNo: number; action: string; status: string; remarks: string | null; by: string | null; at: string; changes: { label: string; before: string; after: string }[] };

/** The history of a document: who changed what and when, with before and after; any earlier version can be downloaded or restored. */
export function VersionList({ orderId, current, versions, canRestore }: { orderId: string; current: number; versions: VersionView[]; canRestore: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  async function restore(v: VersionView) {
    if (!window.confirm(`Restore version ${v.versionNo}? The current version stays in the history.`)) return;
    setBusy(v.versionNo);
    setMsg(null);
    const r = await restoreVersion({ id: orderId, versionNo: v.versionNo, expectedVersion: current });
    setBusy(null);
    if (!r.ok) return setMsg(r.error);
    router.refresh();
  }
  return (
    <div className="flex flex-col gap-2">
      {msg && <div role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-[13px] text-danger">{msg}</div>}
      {versions.map((v) => (
        <div key={v.id} className="rounded-lg border border-border bg-surface-alt px-3 py-2 text-[13px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <b>Version {v.versionNo}</b> · {v.action} · {v.status.replace("_", " ")}
              <span className="ml-2 text-text-muted">{v.at} · {v.by ?? "—"}</span>
              {v.versionNo === current && <span className="ml-2 rounded bg-success-bg px-1.5 py-0.5 text-[11px] font-bold text-success">Current</span>}
            </div>
            <div className="flex items-center gap-3">
              <a href={`/api/ops-documents/${orderId}/export?format=pdf&version=${v.versionNo}`} className="font-semibold text-primary hover:underline">PDF</a>
              {canRestore && v.versionNo !== current && <button type="button" disabled={busy !== null} onClick={() => void restore(v)} className="font-semibold text-text-secondary hover:underline disabled:opacity-50">{busy === v.versionNo ? "Restoring…" : "Restore"}</button>}
            </div>
          </div>
          {v.remarks && <div className="mt-1 text-text-secondary">Remarks: {v.remarks}</div>}
          {v.changes.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-[12.5px] text-text-secondary">
              {v.changes.map((c, i) => <li key={i}><b>{c.label}</b>: <span className="line-through opacity-70">{c.before}</span> → {c.after}</li>)}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

