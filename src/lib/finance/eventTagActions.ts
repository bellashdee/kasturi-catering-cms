"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { runAction, type ActionResult } from "@/lib/actionResult";
import { recordAudit } from "@/lib/audit";
import { pettyCashAccess } from "@/lib/pettyCash/access";
import { autoCountNoFrom } from "@/lib/finance/autocountCosts";

export type TagSource = "petty_cash" | "claim";

/**
 * Key in (or clear) the AutoCount Invoice No. of a petty cash spending or a staff claim, from the Event P&L tagging list: with the number of
 * an event it counts as a direct cost in that event's P&L. For whoever may see everyone's petty cash (Ms. Penny, Ms. Nabilah, Mr. Adlan).
 * Only that number is changed; the entry stays its owner's. Returns the event the number belongs to (or none found).
 */
export async function setEntryAutoCountNo(input: { source: TagSource; id: string; autoCountNo: string }): Promise<ActionResult<{ autoCountNo: string | null; eventName: string | null }>> {
  return runAction(async () => {
    const session = await getSessionContext();
    if (!session) throw new Error("Please sign in again.");
    const supabase = await createClient();
    const { viewAll } = await pettyCashAccess(supabase, session.userId);
    if (!viewAll) throw new Error("Only the people who can see everyone's petty cash and claims can key in the AutoCount Invoice No. here.");

    const no = autoCountNoFrom(input.autoCountNo) || null;
    let eventName: string | null = null;
    if (no) {
      const { data: events } = await supabase.from("catering_events").select("event_name, autocount_invoice_no").ilike("autocount_invoice_no", `%${no.replace(/[%_]/g, "")}%`).limit(20);
      eventName = (events ?? []).find((e) => autoCountNoFrom(e.autocount_invoice_no) === no)?.event_name ?? null;
    }

    let companyId: string;
    let before: string | null;
    let what: string;
    if (input.source === "petty_cash") {
      const { data: row } = await supabase.from("operation_petty_cash").select("id, company_id, entry_type, entry_date, amount, person_name, autocount_invoice_no").eq("id", input.id).maybeSingle();
      if (!row) throw new Error("This petty cash entry was not found.");
      if (row.entry_type !== "expense") throw new Error("Only money spent can be counted in an event.");
      const { error } = await supabase.from("operation_petty_cash").update({ autocount_invoice_no: no }).eq("id", row.id);
      if (error) throw error;
      companyId = row.company_id;
      before = row.autocount_invoice_no;
      what = `Petty cash ${row.person_name ?? ""} ${row.entry_date} RM ${Number(row.amount).toFixed(2)}`;
    } else {
      const { data: row } = await supabase.from("petty_cash_transactions").select("id, company_id, type, transaction_date, amount, claimant_name, person_name, autocount_invoice_no").eq("id", input.id).maybeSingle();
      if (!row) throw new Error("This claim was not found (it needs Admin & Finance access).");
      if (row.type !== "expense") throw new Error("Only money spent can be counted in an event.");
      const { error } = await supabase.from("petty_cash_transactions").update({ autocount_invoice_no: no }).eq("id", row.id);
      if (error) throw error;
      companyId = row.company_id;
      before = row.autocount_invoice_no;
      what = `Claim ${row.claimant_name ?? row.person_name ?? ""} ${row.transaction_date} RM ${Number(row.amount).toFixed(2)}`;
    }
    await recordAudit({
      companyId,
      relatedTable: input.source === "petty_cash" ? "operation_petty_cash" : "petty_cash_transactions",
      relatedId: input.id,
      action: "autocount_no_set",
      previousValue: before ? `${what} · AutoCount ${before}` : undefined,
      newValue: no ? `${what} · AutoCount ${no}${eventName ? ` (${eventName})` : ""}` : `${what} · AutoCount removed`,
    });
    revalidatePath("/spending/event-tagging");
    revalidatePath("/spending/petty-cash");
    revalidatePath("/finance/event-pnl", "layout");
    return { autoCountNo: no, eventName };
  }, "Could not save the AutoCount Invoice No.");
}
