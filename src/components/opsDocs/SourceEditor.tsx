"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cancelSource, deleteSource, generateEo, saveSource } from "@/lib/opsDocs/actions";
import { sourceMissing } from "@/lib/opsDocs/generate";
import type { ExtractionNotes } from "@/lib/opsDocs/db";
import type { SourceData, SourceItem } from "@/lib/opsDocs/types";
import { ISSUER_OPTIONS, SOURCE_KIND_LABEL, matchIssuer } from "@/lib/opsDocs/types";
import { AREA, BTN, BTN_DANGER, BTN_PRIMARY, INPUT, LABEL } from "./ui";

type Field = { key: keyof SourceData; label: string; area?: boolean; date?: boolean; need?: string; wide?: boolean; choices?: readonly string[]; list?: string };

export type CustomerChoice = { name: string; contact_person: string | null; phone: string | null; email: string | null; billing_address: string | null; sales_agent: string | null };

const GROUPS: { title: string; fields: Field[] }[] = [
  {
    title: "Document",
    fields: [
      { key: "companyName", label: "Company (issued by)", choices: ISSUER_OPTIONS, wide: true },
      { key: "docNumber", label: "Quotation / Invoice Number", need: "Quotation / Invoice Number" },
      { key: "docDate", label: "Document Date", date: true },
      { key: "terms", label: "Terms (e.g. C.O.D.)" },
    ],
  },
  {
    title: "Customer",
    fields: [
      { key: "customerName", label: "Customer Name (choose from the list or type)", need: "Customer Name", list: "ops-customers", wide: true },
      { key: "contactPerson", label: "Contact Person" },
      { key: "customerContact", label: "Customer Contact Number" },
      { key: "customerEmail", label: "Customer Email" },
      { key: "salesPerson", label: "Sales Person" },
      { key: "customerAddress", label: "Customer Address", area: true, wide: true },
    ],
  },
  {
    title: "Event",
    fields: [
      { key: "eventName", label: "Event Name", need: "Event Name" },
      { key: "eventDate", label: "Event Date", date: true, need: "Event Date" },
      { key: "eventTime", label: "Event Time", need: "Event Time / Delivery Time" },
      { key: "deliveryTime", label: "Delivery Time", need: "Event Time / Delivery Time" },
      { key: "venue", label: "Event Venue", area: true, need: "Event Venue", wide: true },
      { key: "totalPax", label: "Total Pax", need: "Total Pax" },
    ],
  },
  {
    title: "Notes",
    fields: [
      { key: "remarks", label: "Remarks", area: true, wide: true },
      { key: "specialInstructions", label: "Special Instructions", area: true, wide: true },
      { key: "setupRequirements", label: "Setup Requirements", area: true, wide: true },
    ],
  },
];

const AMOUNTS: Field[] = [
  { key: "subtotal", label: "Subtotal" },
  { key: "discount", label: "Discount" },
  { key: "tax", label: "Tax" },
  { key: "total", label: "Total Amount" },
];

const BLANK: SourceItem = { description: "", quantity: "", unit: "", unitPrice: "", amount: "" };

export function SourceEditor(props: {
  id: string;
  kind: "quotation" | "invoice" | "other";
  data: SourceData;
  notes: ExtractionNotes | null;
  eventId: string | null;
  documentId: string | null;
  events: { id: string; label: string }[];
  customers: CustomerChoice[];
  existingEoId: string | null;
  cancelled: boolean;
  startEditing: boolean;
  canDelete: boolean;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState<SourceData>(props.data);
  const [kind, setKind] = useState(props.kind);
  const [eventId, setEventId] = useState(props.eventId ?? "");
  const [saved, setSaved] = useState({ data: props.data, kind: props.kind, eventId: props.eventId ?? "" });
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const missing = useMemo(() => sourceMissing(data), [data]);
  const dirty = JSON.stringify({ data, kind, eventId }) !== JSON.stringify(saved);
  const [editing, setEditing] = useState(props.startEditing && !props.cancelled);
  const locked = props.cancelled || !editing;

  const set = (k: keyof SourceData, v: string) => setData((d) => ({ ...d, [k]: v }));
  // choosing a customer from the list fills the parts that are still empty (what is already there is never overwritten)
  const setCustomer = (name: string) =>
    setData((d) => {
      const c = props.customers.find((x) => x.name.trim().toLowerCase() === name.trim().toLowerCase());
      if (!c) return { ...d, customerName: name };
      return {
        ...d,
        customerName: c.name,
        customerAddress: d.customerAddress || c.billing_address || "",
        contactPerson: d.contactPerson || c.contact_person || "",
        customerContact: d.customerContact || c.phone || "",
        customerEmail: d.customerEmail || c.email || "",
        salesPerson: d.salesPerson || c.sales_agent || "",
      };
    });
  const setItem = (i: number, k: keyof SourceItem, v: string) => setData((d) => ({ ...d, items: d.items.map((it, n) => (n === i ? { ...it, [k]: v } : it)) }));

  async function save(): Promise<boolean> {
    setBusy("save");
    setMsg(null);
    const res = await saveSource({ id: props.id, kind, data, eventId: eventId || null });
    setBusy(null);
    if (!res.ok) {
      setMsg({ ok: false, text: res.error });
      return false;
    }
    setSaved({ data, kind, eventId });
    setEditing(false);
    setMsg({ ok: true, text: "Saved." });
    router.refresh();
    return true;
  }

  async function makeEo() {
    if (dirty && !(await save())) return;
    setBusy("eo");
    const res = await generateEo(props.id);
    setBusy(null);
    if (!res.ok) return setMsg({ ok: false, text: res.error });
    router.push(`/catering/documents/${res.id}`);
  }

  async function cancel() {
    if (!window.confirm("Cancel this uploaded document? Its number can then be uploaded again.")) return;
    setBusy("cancel");
    const res = await cancelSource(props.id);
    setBusy(null);
    if (!res.ok) return setMsg({ ok: false, text: res.error });
    router.push("/catering/documents");
  }

  async function remove() {
    if (!window.confirm("Delete this uploaded document for good? This cannot be undone.")) return;
    setBusy("delete");
    const res = await deleteSource(props.id);
    setBusy(null);
    if (!res.ok) return setMsg({ ok: false, text: res.error });
    router.push("/catering/documents");
  }

  const firstQty = data.items.find((i) => i.quantity)?.quantity ?? "";

  return (
    <div className="flex flex-col gap-4">
      {props.notes && !props.notes.read && (
        <div className="rounded-xl border border-warning/40 bg-warning-bg px-4 py-3 text-[13px] text-warning">
          <b>The document could not be read automatically.</b> {props.notes.message} Fill in the details below from the original{props.documentId ? " (use “View original”)" : ""}.
        </div>
      )}
      {props.notes?.companyWarning && <div className="rounded-xl border border-warning/40 bg-warning-bg px-4 py-3 text-[13px] text-warning">{props.notes.companyWarning}</div>}
      {props.notes?.read && ((props.notes.issues?.length ?? 0) > 0 || (props.notes.checks ?? []).some((c) => !c.ok) || props.notes.legibility === "partial") && (
        <div className="rounded-xl border border-warning/40 bg-warning-bg px-4 py-3 text-[13px] text-warning">
          <b>Check these against the original before you rely on them:</b>
          <ul className="ml-5 mt-1 list-disc">
            {props.notes.legibility === "partial" && <li>Only part of the document was legible.</li>}
            {(props.notes.issues ?? []).map((i, k) => <li key={k}>{i}</li>)}
            {(props.notes.checks ?? []).filter((c) => !c.ok).map((c, k) => <li key={`c${k}`}>{c.name}: {c.detail}</li>)}
          </ul>
        </div>
      )}
      {missing.length > 0 && (
        <div className="rounded-xl border border-border-strong bg-surface-alt px-4 py-3 text-[13px] text-text">
          <b>Missing Information</b> (not on the document, please complete): {missing.join(", ")}.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <label className={LABEL}>
          Document type
          <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} disabled={locked} className={`${INPUT} w-44`}>
            {Object.entries(SOURCE_KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <label className={LABEL}>
          Linked event (optional)
          <select value={eventId} onChange={(e) => setEventId(e.target.value)} disabled={locked} className={`${INPUT} w-80`}>
            <option value="">Not linked</option>
            {props.events.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
          </select>
        </label>
      </div>

      {GROUPS.map((g) => (
        <fieldset key={g.title} className="rounded-xl border border-border bg-surface p-4">
          <legend className="px-1 text-[13px] font-bold text-text">{g.title}</legend>
          <div className="grid gap-3 md:grid-cols-2">
            {g.title === "Customer" && <datalist id="ops-customers">{props.customers.map((c) => <option key={c.name} value={c.name} />)}</datalist>}
            {g.fields.map((f) => {
              const empty = !!f.need && missing.includes(f.need) && !String(data[f.key]).trim();
              const cls = `${f.area ? AREA : INPUT} ${empty ? "border-warning bg-warning-bg/40" : ""}`;
              return (
                <label key={f.key} className={`${LABEL} ${f.wide ? "md:col-span-2" : ""}`}>
                  <span>{f.label}{empty && <span className="ml-2 rounded bg-warning-bg px-1.5 py-0.5 text-[11px] font-bold text-warning">Missing Information</span>}</span>
                  {f.choices ? (
                    <select value={matchIssuer(String(data[f.key]))} onChange={(e) => set(f.key, e.target.value)} disabled={locked} className={cls}>
                      <option value="">- choose -</option>
                      {f.choices.map((o) => <option key={o} value={o}>{o}</option>)}
                      {matchIssuer(String(data[f.key])) && !f.choices.includes(matchIssuer(String(data[f.key]))) && <option value={matchIssuer(String(data[f.key]))}>{matchIssuer(String(data[f.key]))}</option>}
                    </select>
                  ) : f.area ? (
                    <textarea rows={2} value={String(data[f.key])} onChange={(e) => set(f.key, e.target.value)} disabled={locked} className={cls} />
                  ) : (
                    <input type={f.date ? "date" : "text"} list={f.list} value={String(data[f.key])} onChange={(e) => (f.key === "customerName" ? setCustomer(e.target.value) : set(f.key, e.target.value))} disabled={locked} className={cls} />
                  )}
                  {f.key === "totalPax" && !data.totalPax && firstQty && (
                    <button type="button" className="self-start text-[12px] font-semibold text-primary hover:underline" onClick={() => set("totalPax", firstQty)}>
                      The first line has quantity {firstQty}: use it as Total Pax?
                    </button>
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}

      <fieldset className="rounded-xl border border-border bg-surface p-4">
        <legend className="px-1 text-[13px] font-bold text-text">Menu / Food items (as printed on the document)</legend>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-[13px]">
            <thead>
              <tr className="text-left text-[12px] text-text-secondary"><th className="w-8 pb-1">No</th><th className="pb-1">Description</th><th className="w-20 pb-1">Qty</th><th className="w-20 pb-1">Unit</th><th className="w-24 pb-1">Unit Price</th><th className="w-28 pb-1">Amount</th><th className="w-8" /></tr>
            </thead>
            <tbody>
              {data.items.map((it, i) => (
                <tr key={i} className="align-top">
                  <td className="py-1 pr-1 text-text-muted">{i + 1}</td>
                  <td className="py-1 pr-1"><textarea rows={2} value={it.description} onChange={(e) => setItem(i, "description", e.target.value)} disabled={locked} className={AREA} /></td>
                  <td className="py-1 pr-1"><input value={it.quantity} onChange={(e) => setItem(i, "quantity", e.target.value)} disabled={locked} className={INPUT} /></td>
                  <td className="py-1 pr-1"><input value={it.unit} onChange={(e) => setItem(i, "unit", e.target.value)} disabled={locked} className={INPUT} /></td>
                  <td className="py-1 pr-1"><input value={it.unitPrice} onChange={(e) => setItem(i, "unitPrice", e.target.value)} disabled={locked} className={INPUT} /></td>
                  <td className="py-1 pr-1"><input value={it.amount} onChange={(e) => setItem(i, "amount", e.target.value)} disabled={locked} className={INPUT} /></td>
                  <td className="py-1"><button type="button" disabled={locked} aria-label={`Remove line ${i + 1}`} onClick={() => setData((d) => ({ ...d, items: d.items.filter((_, n) => n !== i) }))} className="h-9 px-2 text-danger">✕</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button type="button" disabled={locked} onClick={() => setData((d) => ({ ...d, items: [...d.items, { ...BLANK }] }))} className={`${BTN} mt-2`}>+ Add line</button>
        <div className="mt-3 grid gap-3 md:grid-cols-4">
          {AMOUNTS.map((f) => (
            <label key={f.key} className={LABEL}>
              {f.label} (as printed)
              <input value={String(data[f.key])} onChange={(e) => set(f.key, e.target.value)} disabled={locked} className={INPUT} />
            </label>
          ))}
        </div>
        <p className="mt-2 text-[12px] text-text-muted">Prices, tax, discount and totals are kept exactly as printed on the AutoCount document. They are never recalculated and are not printed on the Event Order or Delivery Order.</p>
      </fieldset>

      {msg && <div role="alert" className={`rounded-lg border px-3 py-2 text-[13px] ${msg.ok ? "border-success/30 bg-success-bg text-success" : "border-danger/30 bg-danger-bg text-danger"}`}>{msg.text}</div>}

      <div className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t border-border bg-bg/95 py-3">
        {editing ? (
          <>
            <button type="button" disabled={!dirty || busy !== null} onClick={() => void save()} className={BTN_PRIMARY}>{busy === "save" ? "Saving…" : "Save"}</button>
            <button type="button" disabled={busy !== null} onClick={() => { setData(saved.data); setKind(saved.kind); setEventId(saved.eventId); setMsg(null); setEditing(false); }} className={BTN}>Cancel Edit</button>
          </>
        ) : (
          !props.cancelled && <button type="button" disabled={busy !== null} onClick={() => { setMsg(null); setEditing(true); }} className={BTN_PRIMARY}>Edit</button>
        )}
        {props.existingEoId ? (
          <Link href={`/catering/documents/${props.existingEoId}`} className={BTN}>Open Event Order</Link>
        ) : (
          !props.cancelled && <button type="button" disabled={busy !== null} onClick={() => void makeEo()} className={editing ? BTN : BTN_PRIMARY}>{busy === "eo" ? "Making…" : dirty ? "Save & make Event Order" : "Make Event Order"}</button>
        )}
        <span className="flex-1" />
        {!props.cancelled && <button type="button" disabled={busy !== null} onClick={() => void cancel()} className={BTN}>Cancel this document</button>}
        {props.isAdmin && props.canDelete && <button type="button" disabled={busy !== null} onClick={() => void remove()} className={BTN_DANGER}>{busy === "delete" ? "Deleting…" : "Delete"}</button>}
      </div>
    </div>
  );
}
