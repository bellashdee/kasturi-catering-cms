"use server";

import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { resolveCompanyScope } from "@/lib/companyScope";
import { getDashboardData } from "@/lib/queries/dashboard";
import { todayInMalaysia } from "@/lib/format";
import { buildReminders, type Reminder } from "@/lib/notifications/reminders";
import { canAccessModule } from "@/lib/modules";
import { syncPriorityNotifications } from "@/lib/priority/sync";
import { companyPageShown, SIGNATURE } from "@/lib/companyPages";
import { loadUpcomingJdt } from "@/lib/catering/jdtSchedule";
import { formatTime12 } from "@/lib/format";

export type RemindersResult = { ok: true; items: Reminder[] } | { ok: false; error: string };

/** The bell's reminders for the company currently being viewed (checked against the signed-in person's access on the server). */
export async function getReminders(companyId: string | null): Promise<RemindersResult> {
  try {
    const session = await getSessionContext();
    if (!session) return { ok: false, error: "Not signed in." };
    const supabase = await createClient();
    const { data: companies } = await supabase.from("companies").select("id, name");
    const { targetCompanyIds } = resolveCompanyScope(session, companies ?? [], companyId ?? undefined);
    if (targetCompanyIds.length === 0) return { ok: true, items: [] };
    const data = await getDashboardData(supabase, targetCompanyIds, session.allowedModules);
    let items = buildReminders(data, session.allowedModules, todayInMalaysia());
    // outstanding supplier payments (and the Finance payments) are for the Director of Finance only: she pays the suppliers
    const { data: getsPaymentReminders } = await supabase.rpc("user_gets_payment_reminders");
    if (getsPaymentReminders !== true) items = items.filter((i) => !/supplier (invoice|payment)|Finance payment/i.test(i.title));
    // customer payment proofs sent by sales agents that nobody has reviewed yet
    if (canAccessModule(session.allowedModules, "finance-admin")) {
      const { count } = await supabase.from("payment_proof_submissions").select("id", { count: "exact", head: true }).in("company_id", targetCompanyIds).eq("status", "pending");
      if (count && count > 0) items.unshift({ severity: "warning", title: `Payment proofs waiting for review: ${count}`, meta: "Admin & Finance · Payment Proofs", href: "/finance/payment-proofs" });
    }
    // reminders of Madam Penny's Priority Centre (tasks, supplier payments, approvals): created when due, shown until read
    try {
      await syncPriorityNotifications(supabase, session);
      const { data: notes } = await supabase.from("priority_notifications").select("id, severity, title, body, href, created_at, item_type").eq("user_id", session.userId).is("read_at", null).order("created_at", { ascending: false }).limit(30);
      const rank = { danger: 0, warning: 1, info: 2 } as const;
      const mine: Reminder[] = (notes ?? [])
        // an amendment by somebody else (event / quotation request) shows what changed; the rest come from the Priority Centre
        .map((n) => ({ severity: n.severity as Reminder["severity"], title: n.title, meta: n.item_type.endsWith("_amended") ? n.body ?? "" : n.body ? `Priority Centre · ${n.body}` : "Priority Centre", href: n.href ?? "/priority-centre" }))
        .sort((a, b) => rank[a.severity] - rank[b.severity]);
      items.unshift(...mine);
    } catch (err) {
      console.warn("Priority Centre reminders could not be loaded:", err instanceof Error ? err.message : err);
    }
    // JDT match dates in the next 7 days whose menu or pax is still pending: every department is told (Kitchen, Operations, Purchasing, Drivers ...)
    // (JDT FC is Signature Solution's customer: only while Signature Solution is among the companies viewed)
    const viewedNames = (companies ?? []).filter((c) => targetCompanyIds.includes(c.id)).map((c) => c.name);
    if (viewedNames.includes(SIGNATURE)) {
      try {
        const today = todayInMalaysia();
        const soon = (await loadUpcomingJdt(today, 7)).filter((r) => !r.away && r.status !== "cancelled" && (r.menu === "Pending" || r.pax === "Pending"));
        const canOpen = canAccessModule(session.allowedModules, "catering");
        for (const r of soon.reverse()) {
          const [y, m, d] = r.date.split("-");
          items.unshift({
            severity: r.date === today ? "danger" : "warning",
            title: `JDT match ${d}/${m}/${y}: menu ${r.menu === "Pending" ? "pending" : "in"}, pax ${r.pax === "Pending" ? "pending" : "in"}`,
            meta: `Signature Solution · ${[r.match, r.kickOff ? `kick-off ${formatTime12(r.kickOff)}` : "", r.venue ?? ""].filter(Boolean).join(" · ")}`,
            href: canOpen ? `/catering/${r.id}` : "/bulletin",
          });
        }
      } catch (err) {
        console.warn("JDT reminders could not be loaded:", err instanceof Error ? err.message : err);
      }
    }
    // each company has its own pages: no reminder that opens a page of another company (O2 Life: no catering or Operation Management page)
    items = items.filter((i) => companyPageShown(i.href ?? "", viewedNames));
    return { ok: true, items };
  } catch {
    return { ok: false, error: "Could not load reminders. Try again." };
  }
}
