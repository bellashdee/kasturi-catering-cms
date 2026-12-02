"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { runAction, type ActionResult } from "@/lib/actionResult";
import { recordAudit } from "@/lib/audit";
import { pettyCashAccess } from "@/lib/pettyCash/access";
import { autoCountNoFrom } from "@/lib/finance/autocountCosts";

/**
 * Attach a petty cash spending (anyone's) to an event, or take it off: the entry gets the event's AutoCount Invoice No., so it counts
 * as a direct cost in that event's P&L. For whoever may see everyone's petty cash (Ms. Penny, Ms. Nabilah, Mr. Adlan) and may work
 * on the event's P&L. Only that number is changed; the entry itself stays its owner's.
 */
export async function setPettyCashEvent(input: { entryId: string; eventId: string; attach: boolean }): Promise<ActionResult> {
  return runAction(async () => {
    const session = await getSessionContext();
    if (!session) throw new Error("Please sign in again.");
    const supabase = await createClient();
    const { viewAll } = await pettyCashAccess(supabase, session.userId);
    if (!viewAll) throw new Error("Only the people who can see everyone's petty cash can attach it to an event.");

    const { data: event } = await supabase.from("catering_events").select("id, company_id, event_name, autocount_invoice_no").eq("id", input.eventId).maybeSingle();
    if (!event) throw new Error("This event was not found.");
    const { data: ok } = await supabase.rpc("user_can_manage_event_pnl", { target_company_id: event.company_id });
    if (ok !== true) throw new Error("You cannot change this event's P&L.");
    const eventNo = autoCountNoFrom(event.autocount_invoice_no);
    if (!eventNo) throw new Error("Key in this event's AutoCount Invoice No. first (Catering → the event → Edit), then attach the petty cash.");

    const { data: entry } = await supabase.from("operation_petty_cash").select("id, company_id, shared_company_ids, entry_type, entry_date, amount, description, person_name, autocount_invoice_no").eq("id", input.entryId).maybeSingle();
    if (!entry) throw new Error("This petty cash entry was not found.");
    if (entry.entry_type !== "expense") throw new Error("Only money spent can be attached to an event.");
    const current = autoCountNoFrom(entry.autocount_invoice_no);
    if (input.attach) {
      if (current && current !== eventNo) throw new Error(`This spending is already attached to another event (AutoCount ${entry.autocount_invoice_no}).`);
    } else if (current !== eventNo) {
      throw new Error("This spending is not attached to this event.");
    }

    const { error } = await supabase.from("operation_petty_cash").update({ autocount_invoice_no: input.attach ? eventNo : null }).eq("id", entry.id);
    if (error) throw error;
    const what = `${entry.person_name ?? "—"} · ${entry.entry_date} · RM ${Number(entry.amount).toFixed(2)}${entry.description ? ` · ${entry.description}` : ""}`;
    await recordAudit({
      companyId: event.company_id,
      relatedTable: "event_pnl",
      relatedId: event.id,
      action: input.attach ? "cost_added" : "cost_removed",
      ...(input.attach ? { newValue: `Petty cash attached: ${what}` } : { previousValue: `Petty cash taken off: ${what}` }),
    });
    revalidatePath(`/finance/event-pnl/${event.id}`);
    revalidatePath("/finance/event-pnl");
    revalidatePath("/spending/petty-cash");
    return {};
  }, "Could not change the petty cash of this event.");
}
