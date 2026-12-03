"use server";

import { CATERING_COMPANY_IDS } from "@/lib/cateringCompanies";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { runAction, type ActionResult } from "@/lib/actionResult";
import { loose, type ExtractionNotes, type OrderRow, type SourceRow, type Loose } from "./db";
import { cleanOrder, diffOrder, doFromEo, eoFromSource, normalizeDocNumber, orderMissing, sourceFromExtracted, syncDoWithEo, emptySource } from "./generate";
import type { Change, DoData, DocKind, DocStatus, EoData, OrderData, SourceData } from "./types";
import { STATUS_LABEL } from "./types";

const BASE = "/catering/documents";

async function context() {
  const session = await getSessionContext();
  if (!session) throw new Error("Please sign in again.");
  const supabase = loose(await createClient());
  return { session, supabase };
}

async function isAdmin(supabase: Loose, companyId: string): Promise<boolean> {
  const { data } = await supabase.rpc("user_is_company_admin", { target_company_id: companyId });
  return data === true;
}

function dbError(err: { code?: string; message?: string } | null, fallback: string): Error {
  if (err?.code === "23505") return new Error("This document already exists.");
  return new Error(err?.message || fallback);
}

const looksLikeCompany = (printed: string, selected: string): boolean => {
  const p = printed.toLowerCase();
  const s = selected.toLowerCase();
  for (const key of ["kasturi", "signature", "o2"]) if (s.includes(key)) return p.includes(key);
  return true;
};

/* ───────────────────────── uploaded AutoCount documents ───────────────────────── */

/**
 * Files an uploaded AutoCount document: what the reader found (or an empty form when it could not read it) becomes an editable
 * "source". The same file, or the same quotation / invoice number, is never filed twice.
 */
export async function createSource(input: {
  documentId: string;
  companyId: string;
  extracted: Record<string, unknown> | null;
  notes: ExtractionNotes | null;
}): Promise<ActionResult<{ id: string; duplicate: boolean }>> {
  return runAction(async () => {
    const { session, supabase } = await context();
    if (!CATERING_COMPANY_IDS.includes(input.companyId)) throw new Error("Event Orders and Delivery Orders are only for the catering companies (Kasturi Indah and Signature Solution).");
    const { data: doc } = await supabase.from("documents").select("id, company_id, uploaded_by, storage_path, original_filename").eq("id", input.documentId).maybeSingle();
    if (!doc || doc.company_id !== input.companyId) throw new Error("The uploaded file was not found. Upload it again.");
    if (doc.uploaded_by !== session.userId) throw new Error("Only the person who uploaded the file can file it.");

    // what is in the file, whatever its name
    const { data: blob } = await supabase.storage.from("documents").download(doc.storage_path);
    const hash = blob ? createHash("sha256").update(Buffer.from(await blob.arrayBuffer())).digest("hex") : null;

    const data: SourceData = input.extracted ? sourceFromExtracted(input.extracted) : emptySource();
    const kindRaw = input.extracted?.document_kind;
    const kind: SourceRow["source_kind"] = kindRaw === "quotation" || kindRaw === "invoice" ? kindRaw : "other";
    const norm = normalizeDocNumber(data.docNumber);

    const dropUpload = async () => {
      await supabase.from("documents").delete().eq("id", doc.id);
      await supabase.storage.from("documents").remove([doc.storage_path]);
    };
    if (hash) {
      const { data: same } = await supabase.from("doc_sources").select("id").eq("company_id", input.companyId).eq("file_hash", hash).neq("status", "cancelled").maybeSingle();
      if (same) {
        await dropUpload();
        return { id: same.id as string, duplicate: true };
      }
    }
    if (norm) {
      const { data: same } = await supabase.from("doc_sources").select("id").eq("company_id", input.companyId).eq("source_kind", kind).eq("doc_number_norm", norm).neq("status", "cancelled").maybeSingle();
      if (same) {
        await dropUpload();
        return { id: same.id as string, duplicate: true };
      }
    }

    // the event this document belongs to: the one that already carries this AutoCount number (only when exactly one does)
    let eventId: string | null = null;
    if (data.docNumber) {
      const column = kind === "quotation" ? "autocount_quotation_no" : "autocount_invoice_no";
      const { data: events } = await supabase.from("catering_events").select("id").eq("company_id", input.companyId).ilike(column, data.docNumber.trim()).limit(2);
      if (events && events.length === 1) eventId = events[0].id as string;
    }

    const { data: company } = await supabase.from("companies").select("name").eq("id", input.companyId).maybeSingle();
    const notes: ExtractionNotes = { ...(input.notes ?? { read: false }), filename: doc.original_filename };
    if (data.companyName && company?.name && !looksLikeCompany(data.companyName, company.name)) {
      notes.companyWarning = `This document is issued by "${data.companyName}" but it was filed under ${company.name}. Check that the company is right before making an EO.`;
    }

    const { data: row, error } = await supabase
      .from("doc_sources")
      .insert({
        company_id: input.companyId,
        document_id: doc.id,
        source_kind: kind,
        doc_number: data.docNumber || null,
        doc_number_norm: norm,
        file_hash: hash,
        status: "extracted",
        data,
        raw_extracted: input.extracted,
        extraction_notes: notes,
        event_id: eventId,
        created_by: session.userId,
      })
      .select("id")
      .single();
    if (error) throw dbError(error, "The document could not be filed.");
    await supabase.from("documents").update({ module: "doc_source", related_table: "doc_sources", related_id: row.id }).eq("id", doc.id);
    revalidatePath(BASE);
    return { id: row.id as string, duplicate: false };
  }, "The document could not be filed.");
}

/** Saves the corrected / completed details of an uploaded document. The original reading stays untouched. */
export async function saveSource(input: { id: string; kind: SourceRow["source_kind"]; data: SourceData; eventId: string | null }): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await context();
    const { data: row } = await supabase.from("doc_sources").select("id, company_id, status").eq("id", input.id).maybeSingle();
    if (!row) throw new Error("This document was not found.");
    if (row.status === "cancelled") throw new Error("This document was cancelled.");
    const d = input.data;
    const clean: SourceData = {
      ...d,
      items: (d.items ?? []).map((it) => ({ description: it.description.trim(), quantity: it.quantity.trim(), unit: it.unit.trim(), unitPrice: it.unitPrice.trim(), amount: it.amount.trim() })).filter((it) => it.description || it.quantity || it.amount),
    };
    for (const k of Object.keys(clean) as (keyof SourceData)[]) if (typeof clean[k] === "string") (clean as Record<string, unknown>)[k] = (clean[k] as string).trim();
    const { error } = await supabase
      .from("doc_sources")
      .update({ data: clean, source_kind: input.kind, doc_number: clean.docNumber || null, doc_number_norm: normalizeDocNumber(clean.docNumber), status: "reviewed", event_id: input.eventId })
      .eq("id", input.id);
    if (error) throw dbError(error, "Could not save.");
    revalidatePath(`${BASE}/source/${input.id}`);
    revalidatePath(BASE);
    return {};
  }, "Could not save the details.");
}

/** Cancels an uploaded document (its number can then be uploaded again). Not possible while it has a live Event Order. */
export async function cancelSource(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await context();
    const { data: row } = await supabase.from("doc_sources").select("id, company_id").eq("id", id).maybeSingle();
    if (!row) throw new Error("This document was not found.");
    const { data: live } = await supabase.from("doc_orders").select("id").eq("source_id", id).neq("status", "cancelled").limit(1);
    if (live && live.length > 0) throw new Error("This document has an Event Order. Cancel the Event Order and its Delivery Order first.");
    const { error } = await supabase.from("doc_sources").update({ status: "cancelled" }).eq("id", id);
    if (error) throw dbError(error, "Could not cancel.");
    revalidatePath(BASE);
    return {};
  }, "Could not cancel the document.");
}

/** Deletes an uploaded document for good. Only when no Event Order / Delivery Order was ever made from it (those keep their history), and only a company admin. */
export async function deleteSource(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await context();
    const { data: row } = await supabase.from("doc_sources").select("id").eq("id", id).maybeSingle();
    if (!row) throw new Error("This document was not found.");
    const { data: made } = await supabase.from("doc_orders").select("id").eq("source_id", id).limit(1);
    if (made && made.length > 0) throw new Error("An Event Order / Delivery Order was made from this document, and their history must be kept. Use Cancel instead of Delete.");
    const { data: gone, error } = await supabase.from("doc_sources").delete().eq("id", id).select("id");
    if (error) throw dbError(error, "Could not delete.");
    if (!gone || gone.length === 0) throw new Error("Only a company admin can delete a document.");
    revalidatePath(BASE);
    return {};
  }, "Could not delete the document.");
}

/* ───────────────────────── Event Orders and Delivery Orders ───────────────────────── */

async function addVersion(supabase: Loose, order: { id: string; company_id: string }, v: { version: number; action: string; status: DocStatus; data: unknown; changes: Change[]; remarks?: string | null; userId: string; userName: string }) {
  const { error } = await supabase.from("doc_versions").insert({
    order_id: order.id,
    company_id: order.company_id,
    version_no: v.version,
    action: v.action,
    status: v.status,
    data: v.data,
    changes: v.changes,
    remarks: v.remarks?.trim() || null,
    changed_by: v.userId,
    changed_by_name: v.userName,
  });
  if (error) throw dbError(error, "The change could not be recorded.");
}

async function loadOrder(supabase: Loose, id: string): Promise<OrderRow> {
  const { data } = await supabase.from("doc_orders").select("*").eq("id", id).maybeSingle();
  if (!data) throw new Error("This document was not found.");
  return data as OrderRow;
}

async function nextNumber(supabase: Loose, companyId: string, kind: DocKind): Promise<string> {
  const { data, error } = await supabase.rpc("next_doc_number", { p_company: companyId, p_kind: kind });
  if (error || typeof data !== "string") throw new Error(error?.message || "A document number could not be made.");
  return data;
}

/** Makes the Event Order of an uploaded document. A document that already has one opens that one: never a second EO. */
export async function generateEo(sourceId: string): Promise<ActionResult<{ id: string; existing: boolean }>> {
  return runAction(async () => {
    const { session, supabase } = await context();
    const { data: src } = await supabase.from("doc_sources").select("*").eq("id", sourceId).maybeSingle();
    if (!src) throw new Error("This document was not found.");
    const source = src as SourceRow;
    if (source.status === "cancelled") throw new Error("This document was cancelled.");
    const { data: have } = await supabase.from("doc_orders").select("id").eq("source_id", sourceId).eq("kind", "eo").eq("is_copy", false).neq("status", "cancelled").maybeSingle();
    if (have) return { id: have.id as string, existing: true };

    const number = await nextNumber(supabase, source.company_id, "eo");
    const data = eoFromSource(source.data, source.source_kind);
    const { data: row, error } = await supabase
      .from("doc_orders")
      .insert({ company_id: source.company_id, kind: "eo", doc_number: number, source_id: sourceId, event_id: source.event_id, status: "draft", version: 1, data, prepared_by: session.userId, prepared_by_name: session.fullName })
      .select("id")
      .single();
    if (error) {
      if (error.code === "23505") {
        const { data: again } = await supabase.from("doc_orders").select("id").eq("source_id", sourceId).eq("kind", "eo").eq("is_copy", false).neq("status", "cancelled").maybeSingle();
        if (again) return { id: again.id as string, existing: true };
      }
      throw dbError(error, "The Event Order could not be made.");
    }
    await addVersion(supabase, { id: row.id, company_id: source.company_id }, { version: 1, action: "created", status: "draft", data, changes: [], remarks: `Made from ${source.doc_number ?? "the uploaded document"}`, userId: session.userId, userName: session.fullName });
    revalidatePath(BASE);
    return { id: row.id as string, existing: false };
  }, "The Event Order could not be made.");
}

/** Makes the Delivery Order of an Event Order, from the Event Order's details. One DO for each EO (use Duplicate for more). */
export async function generateDo(eoId: string): Promise<ActionResult<{ id: string; existing: boolean }>> {
  return runAction(async () => {
    const { session, supabase } = await context();
    const eo = await loadOrder(supabase, eoId);
    if (eo.kind !== "eo") throw new Error("A Delivery Order is made from an Event Order.");
    if (eo.status === "cancelled") throw new Error("This Event Order was cancelled.");
    const { data: have } = await supabase.from("doc_orders").select("id").eq("parent_id", eoId).eq("kind", "do").eq("is_copy", false).neq("status", "cancelled").maybeSingle();
    if (have) return { id: have.id as string, existing: true };
    const number = await nextNumber(supabase, eo.company_id, "do");
    const data = doFromEo(eo.data as EoData, eo.doc_number);
    const { data: row, error } = await supabase
      .from("doc_orders")
      .insert({ company_id: eo.company_id, kind: "do", doc_number: number, source_id: eo.source_id, parent_id: eo.id, event_id: eo.event_id, status: "draft", version: 1, data, synced_eo_version: eo.version, prepared_by: session.userId, prepared_by_name: session.fullName })
      .select("id")
      .single();
    if (error) {
      if (error.code === "23505") {
        const { data: again } = await supabase.from("doc_orders").select("id").eq("parent_id", eoId).eq("kind", "do").eq("is_copy", false).neq("status", "cancelled").maybeSingle();
        if (again) return { id: again.id as string, existing: true };
      }
      throw dbError(error, "The Delivery Order could not be made.");
    }
    await addVersion(supabase, { id: row.id, company_id: eo.company_id }, { version: 1, action: "created", status: "draft", data, changes: [], remarks: `Made from ${eo.doc_number}`, userId: session.userId, userName: session.fullName });
    revalidatePath(BASE);
    return { id: row.id as string, existing: false };
  }, "The Delivery Order could not be made.");
}

type SaveInput = { id: string; data: OrderData; remarks?: string; expectedVersion: number };

async function applyChange(supabase: Loose, order: OrderRow, p: { data: OrderData; status: DocStatus; action: string; remarks?: string | null; userId: string; userName: string; extra?: Record<string, unknown> }) {
  const changes = diffOrder(order.data as unknown as Record<string, unknown>, p.data as unknown as Record<string, unknown>);
  const version = order.version + 1;
  const { data: updated, error } = await supabase
    .from("doc_orders")
    .update({ data: p.data, status: p.status, version, ...(p.extra ?? {}) })
    .eq("id", order.id)
    .eq("version", order.version)
    .select("id")
    .maybeSingle();
  if (error) throw dbError(error, "Could not save.");
  if (!updated) throw new Error("Someone else changed this document while you were editing. Open it again to see the latest version.");
  await addVersion(supabase, order, { version, action: p.action, status: p.status, data: p.data, changes, remarks: p.remarks, userId: p.userId, userName: p.userName });
  return { version, changes };
}

/** Saves an edit of a draft (or pending / amended) document. Every save is kept as a new version with what changed. */
export async function saveOrder(input: SaveInput): Promise<ActionResult<{ version: number; changed: number }>> {
  return runAction(async () => {
    const { session, supabase } = await context();
    const order = await loadOrder(supabase, input.id);
    if (order.status === "cancelled") throw new Error("A cancelled document cannot be edited.");
    if (order.status === "approved" || order.status === "issued") throw new Error("This document is approved. Use Amend Document so the change is recorded.");
    if (order.version !== input.expectedVersion) throw new Error("Someone else changed this document. Open it again to see the latest version.");
    const data = cleanOrder(order.kind, input.data);
    if (diffOrder(order.data as unknown as Record<string, unknown>, data as unknown as Record<string, unknown>).length === 0) return { version: order.version, changed: 0 };
    const status: DocStatus = order.status === "pending_review" ? "draft" : order.status;
    const r = await applyChange(supabase, order, { data, status, action: order.status === "amended" ? "amended" : "edited", remarks: input.remarks, userId: session.userId, userName: session.fullName });
    revalidatePath(`${BASE}/${order.id}`);
    revalidatePath(BASE);
    return { version: r.version, changed: r.changes.length };
  }, "Could not save the document.");
}

/** Amends an approved / issued document: a remark is required; the document becomes "Amended" and must be approved again. */
export async function amendOrder(input: SaveInput & { remarks: string }): Promise<ActionResult<{ version: number }>> {
  return runAction(async () => {
    const { session, supabase } = await context();
    const order = await loadOrder(supabase, input.id);
    if (order.status !== "approved" && order.status !== "issued") throw new Error("Only an approved or issued document needs to be amended.");
    if (!input.remarks?.trim()) throw new Error("Write the amendment remark (why it is changed).");
    if (order.version !== input.expectedVersion) throw new Error("Someone else changed this document. Open it again to see the latest version.");
    const data = cleanOrder(order.kind, input.data);
    if (diffOrder(order.data as unknown as Record<string, unknown>, data as unknown as Record<string, unknown>).length === 0) throw new Error("Nothing was changed.");
    const r = await applyChange(supabase, order, { data, status: "amended", action: "amended", remarks: input.remarks, userId: session.userId, userName: session.fullName, extra: { approved_by: null, approved_by_name: null, approved_at: null, issued_at: null } });
    revalidatePath(`${BASE}/${order.id}`);
    revalidatePath(BASE);
    return { version: r.version };
  }, "Could not amend the document.");
}

const ADMIN_STATES: DocStatus[] = ["approved", "issued"];

/** Moves a document along: submit for review, send back, approve, issue, cancel. Approve and issue are for the company admin. */
export async function setOrderStatus(input: { id: string; to: DocStatus; remarks?: string }): Promise<ActionResult> {
  return runAction(async () => {
    const { session, supabase } = await context();
    const order = await loadOrder(supabase, input.id);
    const from = order.status;
    const to = input.to;
    const allowed: Record<DocStatus, DocStatus[]> = {
      draft: ["pending_review", "approved", "cancelled"],
      pending_review: ["draft", "approved", "cancelled"],
      amended: ["pending_review", "approved", "cancelled"],
      approved: ["issued", "cancelled"],
      issued: ["cancelled"],
      cancelled: [],
    };
    if (!allowed[from].includes(to)) throw new Error(`A ${STATUS_LABEL[from]} document cannot become ${STATUS_LABEL[to]}.`);
    const admin = await isAdmin(supabase, order.company_id);
    if ((ADMIN_STATES.includes(to) || ADMIN_STATES.includes(from)) && !admin) throw new Error("Only an admin of this company can do this.");
    if (to === "cancelled" && !input.remarks?.trim()) throw new Error("Write the reason for cancelling.");
    if (to === "approved") {
      const missing = orderMissing(order.kind, order.data);
      if (missing.length > 0) throw new Error(`Complete the missing information first: ${missing.join(", ")}.`);
      if (order.kind === "do") {
        const { data: eo } = await supabase.from("doc_orders").select("status").eq("id", order.parent_id).maybeSingle();
        if (eo && eo.status === "cancelled") throw new Error("The Event Order of this Delivery Order was cancelled.");
      }
    }
    const extra: Record<string, unknown> =
      to === "approved" ? { approved_by: session.userId, approved_by_name: session.fullName, approved_at: new Date().toISOString() } : to === "issued" ? { issued_at: new Date().toISOString() } : {};
    await applyChange(supabase, order, { data: order.data, status: to, action: to === "pending_review" ? "submitted" : to === "draft" ? "returned" : to, remarks: input.remarks, userId: session.userId, userName: session.fullName, extra });
    // cancelling an Event Order also cancels its Delivery Orders
    if (to === "cancelled" && order.kind === "eo") {
      const { data: kids } = await supabase.from("doc_orders").select("*").eq("parent_id", order.id).neq("status", "cancelled");
      for (const k of (kids ?? []) as OrderRow[]) await applyChange(supabase, k, { data: k.data, status: "cancelled", action: "cancelled", remarks: `Event Order ${order.doc_number} was cancelled`, userId: session.userId, userName: session.fullName });
    }
    revalidatePath(`${BASE}/${order.id}`);
    revalidatePath(BASE);
    return {};
  }, "Could not change the status.");
}

/** A copy of a document as a new draft with its own number. */
export async function duplicateOrder(id: string): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const { session, supabase } = await context();
    const order = await loadOrder(supabase, id);
    const number = await nextNumber(supabase, order.company_id, order.kind);
    const { data: row, error } = await supabase
      .from("doc_orders")
      .insert({ company_id: order.company_id, kind: order.kind, doc_number: number, source_id: order.source_id, parent_id: order.parent_id, event_id: order.event_id, status: "draft", version: 1, data: order.data, synced_eo_version: order.synced_eo_version, is_copy: true, prepared_by: session.userId, prepared_by_name: session.fullName })
      .select("id")
      .single();
    if (error) throw dbError(error, "Could not duplicate.");
    await addVersion(supabase, { id: row.id, company_id: order.company_id }, { version: 1, action: "duplicated", status: "draft", data: order.data, changes: [], remarks: `Copy of ${order.doc_number}`, userId: session.userId, userName: session.fullName });
    revalidatePath(BASE);
    return { id: row.id as string };
  }, "Could not duplicate the document.");
}

/** Brings back what an earlier version said. The current version is kept in the history (nothing is overwritten). */
export async function restoreVersion(input: { id: string; versionNo: number; expectedVersion: number }): Promise<ActionResult> {
  return runAction(async () => {
    const { session, supabase } = await context();
    const order = await loadOrder(supabase, input.id);
    if (order.status === "cancelled") throw new Error("A cancelled document cannot be restored.");
    if (order.version !== input.expectedVersion) throw new Error("Someone else changed this document. Open it again to see the latest version.");
    const { data: v } = await supabase.from("doc_versions").select("data, version_no").eq("order_id", order.id).eq("version_no", input.versionNo).maybeSingle();
    if (!v) throw new Error("That version was not found.");
    const data = v.data as OrderData;
    if (diffOrder(order.data as unknown as Record<string, unknown>, data as unknown as Record<string, unknown>).length === 0) throw new Error("This is already what the document says now.");
    const wasApproved = order.status === "approved" || order.status === "issued";
    const status: DocStatus = wasApproved ? "amended" : order.status === "pending_review" ? "draft" : order.status;
    await applyChange(supabase, order, {
      data,
      status,
      action: "restored",
      remarks: `Restored version ${v.version_no}`,
      userId: session.userId,
      userName: session.fullName,
      extra: wasApproved ? { approved_by: null, approved_by_name: null, approved_at: null, issued_at: null } : {},
    });
    revalidatePath(`${BASE}/${order.id}`);
    return {};
  }, "Could not restore that version.");
}

/** Carries an approved change of the Event Order into its Delivery Order (the DO's own remarks and names stay). */
export async function syncDeliveryOrder(doId: string): Promise<ActionResult<{ changed: number }>> {
  return runAction(async () => {
    const { session, supabase } = await context();
    const dro = await loadOrder(supabase, doId);
    if (dro.kind !== "do" || !dro.parent_id) throw new Error("Only a Delivery Order can be updated from its Event Order.");
    if (dro.status === "cancelled") throw new Error("A cancelled document cannot be updated.");
    const eo = await loadOrder(supabase, dro.parent_id);
    if (eo.status !== "approved" && eo.status !== "issued") throw new Error("The Event Order must be approved before its changes go to the Delivery Order.");
    const next = syncDoWithEo(dro.data as DoData, eo.data as EoData, eo.doc_number);
    const changes = diffOrder(dro.data as unknown as Record<string, unknown>, next as unknown as Record<string, unknown>);
    if (changes.length === 0) throw new Error("The Delivery Order already matches the Event Order.");
    const wasApproved = dro.status === "approved" || dro.status === "issued";
    const status: DocStatus = wasApproved ? "amended" : dro.status === "pending_review" ? "draft" : dro.status;
    await applyChange(supabase, dro, {
      data: next,
      status,
      action: "synced",
      remarks: `Updated from ${eo.doc_number} (version ${eo.version})`,
      userId: session.userId,
      userName: session.fullName,
      extra: { synced_eo_version: eo.version, ...(wasApproved ? { approved_by: null, approved_by_name: null, approved_at: null, issued_at: null } : {}) },
    });
    revalidatePath(`${BASE}/${dro.id}`);
    revalidatePath(BASE);
    return { changed: changes.length };
  }, "Could not update the Delivery Order.");
}

/** Links (or unlinks) a document to a catering event so it shows on that event page. */
export async function setOrderEvent(input: { id: string; eventId: string | null }): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await context();
    const order = await loadOrder(supabase, input.id);
    if (input.eventId) {
      const { data: ev } = await supabase.from("catering_events").select("id, company_id").eq("id", input.eventId).maybeSingle();
      if (!ev || ev.company_id !== order.company_id) throw new Error("Choose an event of the same company.");
    }
    const { error } = await supabase.from("doc_orders").update({ event_id: input.eventId }).eq("id", order.id);
    if (error) throw dbError(error, "Could not link the event.");
    revalidatePath(`${BASE}/${order.id}`);
    if (input.eventId) revalidatePath(`/catering/${input.eventId}`);
    return {};
  }, "Could not link the event.");
}

/* ───────────────────────── company letterhead ───────────────────────── */

export async function saveCompanyBranding(input: {
  companyId: string;
  prefix: string;
  registrationNo: string;
  address: string;
  phone: string;
  email: string;
  headerNote: string;
  footerText: string;
  logoPath?: string | null;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { session, supabase } = await context();
    if (!(await isAdmin(supabase, input.companyId))) throw new Error("Only an admin of this company can change its letterhead.");
    const prefix = input.prefix.trim().toUpperCase();
    if (!/^[A-Z0-9]{1,4}$/.test(prefix)) throw new Error("The document code is 1 to 4 letters or digits (for example KI).");
    const { data: used } = await supabase.from("doc_company_settings").select("company_id").eq("prefix", prefix).neq("company_id", input.companyId).limit(1);
    if (used && used.length > 0) throw new Error("Another company already uses this document code. Each company needs its own.");
    const patch: Record<string, unknown> = {
      company_id: input.companyId,
      prefix,
      registration_no: input.registrationNo.trim() || null,
      address: input.address.trim() || null,
      phone: input.phone.trim() || null,
      email: input.email.trim() || null,
      header_note: input.headerNote.trim() || null,
      footer_text: input.footerText.trim() || null,
      updated_by: session.userId,
    };
    if (input.logoPath !== undefined) patch.logo_path = input.logoPath;
    const { error } = await supabase.from("doc_company_settings").upsert(patch, { onConflict: "company_id" });
    if (error) throw dbError(error, "Could not save.");
    revalidatePath(`${BASE}/settings`);
    return {};
  }, "Could not save the letterhead.");
}
