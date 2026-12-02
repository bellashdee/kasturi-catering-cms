"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { runAction, type ActionResult } from "@/lib/actionResult";
import { recordAudit } from "@/lib/audit";
import { EVENT_FILE_KINDS, EVENT_FILE_LABEL, type EventFileKind } from "@/lib/catering/eventFiles";

/**
 * Files an uploaded invoice or BEO (Banquet Event Order) with its event, for the other staff to open when they need it.
 * The file was uploaded to the event's company by the browser; here it is linked to the event.
 */
export async function attachEventFile(input: { eventId: string; documentId: string; kind: EventFileKind }): Promise<ActionResult> {
  return runAction(async () => {
    const session = await getSessionContext();
    if (!session) throw new Error("Please sign in again.");
    if (!EVENT_FILE_KINDS.includes(input.kind)) throw new Error("Choose Invoice or BEO.");
    const supabase = await createClient();
    const { data: event } = await supabase.from("catering_events").select("id, company_id, event_name").eq("id", input.eventId).maybeSingle();
    if (!event) throw new Error("This event was not found.");
    const { data: doc } = await supabase.from("documents").select("id, company_id, uploaded_by, original_filename").eq("id", input.documentId).maybeSingle();
    if (!doc || doc.company_id !== event.company_id) throw new Error("The file was not found. Upload it again.");
    if (doc.uploaded_by !== session.userId) throw new Error("Only the person who uploaded the file can file it.");
    const { error } = await supabase.from("documents").update({ module: input.kind, related_table: "catering_events", related_id: event.id }).eq("id", doc.id);
    if (error) throw error;
    await recordAudit({ companyId: event.company_id, relatedTable: "catering_events", relatedId: event.id, action: "file_uploaded", newValue: `${EVENT_FILE_LABEL[input.kind]} uploaded: ${doc.original_filename}` });
    revalidatePath(`/catering/${event.id}`);
    return {};
  }, "Could not save the file with the event.");
}

/** Removes an invoice / BEO file from the event: the person who uploaded it, or an admin of the company. */
export async function removeEventFile(documentId: string): Promise<ActionResult> {
  return runAction(async () => {
    const session = await getSessionContext();
    if (!session) throw new Error("Please sign in again.");
    const supabase = await createClient();
    const { data: doc } = await supabase.from("documents").select("id, company_id, module, related_table, related_id, uploaded_by, storage_path, original_filename").eq("id", documentId).maybeSingle();
    if (!doc || doc.related_table !== "catering_events" || !EVENT_FILE_KINDS.includes(doc.module as EventFileKind)) throw new Error("This file was not found (it may already be removed).");
    if (doc.uploaded_by !== session.userId) {
      const { data: admin } = await supabase.rpc("user_is_company_admin", { target_company_id: doc.company_id });
      if (admin !== true) throw new Error("Only the person who uploaded this file, or an admin, can remove it.");
    }
    const { error } = await supabase.from("documents").delete().eq("id", doc.id);
    if (error) throw error;
    await supabase.storage.from("documents").remove([doc.storage_path]);
    if (doc.related_id) {
      await recordAudit({ companyId: doc.company_id, relatedTable: "catering_events", relatedId: doc.related_id, action: "file_removed", newValue: `${EVENT_FILE_LABEL[doc.module as EventFileKind]} removed: ${doc.original_filename}` });
      revalidatePath(`/catering/${doc.related_id}`);
    }
    return {};
  }, "Could not remove the file.");
}
