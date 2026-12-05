import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { SectionCard } from "@/components/dashboard/SectionCard";
import { leaveBalanceYears, type LeaveAdjustment } from "@/lib/hr/leaveBalance";
import { LeaveBalanceEditor } from "@/components/hr/LeaveBalanceEditor";
import { untyped } from "@/lib/kitchenPurchase/shared";
import { todayInMalaysia } from "@/lib/format";

type LeaveLike = { leave_type: string; start_date: string; days: number | string | null; status: string };
const n = (v: number) => (Number.isInteger(v) ? String(v) : String(Number(v.toFixed(2))));

/** Leave balance of one staff member: AL and MC of each year (entitled, taken, waiting approval, balance), and the claim-hours replacement leave. */
export async function LeaveBalanceCard({ employeeId, joinDate, leave, supabase, claimHoursHref }: { employeeId: string; joinDate: string | null; leave: LeaveLike[]; supabase: SupabaseClient<Database>; claimHoursHref?: string }) {
  const thisYear = Number(todayInMalaysia().slice(0, 4));
  const db = untyped(supabase);
  const [{ data: usesClaimHours }, { data: balanceRows }, { data: adjRows }, { data: emp }, { data: isEditor }] = await Promise.all([
    db.rpc("employee_uses_claim_hours", { target_employee_id: employeeId }),
    db.rpc("claim_hours_balance", { target_employee_id: employeeId }),
    db.from("leave_balance_adjustments").select("year, al_entitled, al_taken_before, mc_entitled, mc_taken_before, notes").eq("employee_id", employeeId),
    supabase.from("employees").select("company_id, employment_type").eq("id", employeeId).maybeSingle(),
    db.rpc("user_is_leave_editor"),
  ]);
  const { data: isAdmin } = emp ? await db.rpc("user_is_company_admin", { target_company_id: emp.company_id }) : { data: false };
  const canEdit = isEditor === true || isAdmin === true;
  const adjustments = (adjRows ?? []) as LeaveAdjustment[];
  // part-time staff have the part-time minimums of the Employment Act
  const employmentType = emp?.employment_type ?? null;
  const years = leaveBalanceYears(joinDate, leave, thisYear, adjustments, todayInMalaysia(), employmentType);
  const ch = (balanceRows as { approved_hours: number; earned_days: number; used_days: number; balance_days: number; hours_to_next_day: number }[] | null)?.[0];
  const current = years[0];

  return (
    <SectionCard noPrint title={`Leave Balance ${thisYear}`}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-surface-alt p-3">
          <div className="text-[11px] font-bold uppercase tracking-wide text-text-muted">Annual Leave (AL)</div>
          <div className={`mt-1 text-[24px] font-extrabold leading-none ${current.al.available < 0 ? "text-danger" : "text-text"}`}>
            {n(current.al.available)} <span className="text-[13px] font-semibold text-text-secondary">days available now</span>
          </div>
          <div className="mt-1.5 text-[12px] text-text-secondary">
            Earned so far {n(current.al.earned)} of {n(current.al.entitled)} ({current.al.monthsDone} of {current.al.monthsInYear} month{current.al.monthsInYear === 1 ? "" : "s"}, ≈{n(current.al.monthsDone ? Math.round((current.al.earned / current.al.monthsDone) * 100) / 100 : 0)} a month) · taken {n(current.al.taken)}
            {current.al.waiting ? ` · waiting approval ${n(current.al.waiting)}` : ""}
            {current.takenBefore.al > 0 ? ` (incl. ${n(current.takenBefore.al)} before the system)` : ""}
          </div>
          <div className="mt-0.5 text-[11.5px] text-text-muted">By 31 December: {n(current.al.balance)} of {n(current.al.entitled)} left</div>
        </div>
        {[{ label: "Medical Leave (MC)", v: current.mc }].map(({ label, v }) => (
          <div key={label} className="rounded-xl bg-surface-alt p-3">
            <div className="text-[11px] font-bold uppercase tracking-wide text-text-muted">{label}</div>
            <div className={`mt-1 text-[24px] font-extrabold leading-none ${v.balance < 0 ? "text-danger" : "text-text"}`}>
              {n(v.balance)} <span className="text-[13px] font-semibold text-text-secondary">/ {n(v.entitled)} days left</span>
            </div>
            <div className="mt-1.5 text-[12px] text-text-secondary">
              Taken {n(v.taken)}{v.waiting ? ` · waiting approval ${n(v.waiting)}` : ""}
              {label.startsWith("Annual") && current.takenBefore.al > 0 ? ` (incl. ${n(current.takenBefore.al)} before the system)` : ""}
              {label.startsWith("Medical") && current.takenBefore.mc > 0 ? ` (incl. ${n(current.takenBefore.mc)} before the system)` : ""}
            </div>
          </div>
        ))}
        <div className="rounded-xl bg-surface-alt p-3">
          <div className="text-[11px] font-bold uppercase tracking-wide text-text-muted">Hospitalisation Leave (HL)</div>
          <div className={`mt-1 text-[24px] font-extrabold leading-none ${current.hl.balance < 0 ? "text-danger" : "text-text"}`}>
            {n(current.hl.balance)} <span className="text-[13px] font-semibold text-text-secondary">/ {n(current.hl.entitled)} days left</span>
          </div>
          <div className="mt-1.5 text-[12px] text-text-secondary">
            HL taken {n(current.hl.taken)}{current.hl.waiting ? ` · waiting approval ${n(current.hl.waiting)}` : ""} · MC used {n(current.mc.taken + current.mc.waiting)} · 60 days in total including MC
          </div>
        </div>
      </div>

      {canEdit && (
        <div className="mt-2">
          <LeaveBalanceEditor
            employeeId={employeeId}
            thisYear={thisYear}
            adjustments={adjustments.map((a) => ({ ...a, year: Number(a.year) }))}
            actDefaults={Object.fromEntries(leaveBalanceYears(joinDate, leave, thisYear, [], undefined, employmentType).map((y) => [y.year, { al: y.al.entitled, mc: y.mc.entitled }]))}
          />
        </div>
      )}

      {(usesClaimHours === true || (ch && Number(ch.approved_hours) > 0)) && ch && (
        <div className="mt-3 rounded-xl border border-primary/30 bg-surface p-3 text-[13px]">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-bold uppercase tracking-wide text-text-muted">Replacement Leave from Claim Hours</div>
            {claimHoursHref && <Link href={claimHoursHref} className="text-[12.5px] font-semibold text-primary hover:underline">Claim Hours →</Link>}
          </div>
          <div className="mt-1 text-[20px] font-extrabold text-text">{n(Number(ch.balance_days))} day{Number(ch.balance_days) === 1 ? "" : "s"} available</div>
          <div className="text-[12px] text-text-secondary">
            {n(Number(ch.approved_hours))} approved hours = {n(Number(ch.earned_days))} day(s) earned · {n(Number(ch.used_days))} taken / waiting · {n(Number(ch.hours_to_next_day))} more hours to the next day
          </div>
        </div>
      )}

      {years.length > 1 && (
        <div className="-mx-5 -mb-5 mt-4 overflow-x-auto border-t border-border">
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-text-muted">
                <th className="px-5 py-2">Year</th>
                <th className="px-2 py-2 text-right">AL for year</th>
                <th className="px-2 py-2 text-right">AL earned</th>
                <th className="px-2 py-2 text-right">AL taken</th>
                <th className="px-2 py-2 text-right">AL available</th>
                <th className="px-2 py-2 text-right">MC entitled</th>
                <th className="px-2 py-2 text-right">MC taken</th>
                <th className="px-2 py-2 text-right">MC balance</th>
                <th className="px-5 py-2 text-right">HL balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {years.map((y) => (
                <tr key={y.year}>
                  <td className="px-5 py-2 font-semibold text-text">{y.year}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{n(y.al.entitled)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{n(y.al.earned)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{n(y.al.taken + y.al.waiting)}</td>
                  <td className="px-2 py-2 text-right font-bold tabular-nums">{n(y.al.available)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{n(y.mc.entitled)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{n(y.mc.taken + y.mc.waiting)}</td>
                  <td className="px-2 py-2 text-right font-bold tabular-nums">{n(y.mc.balance)}</td>
                  <td className="px-5 py-2 text-right font-bold tabular-nums">{n(y.hl.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className={`${years.length > 1 ? "mt-7" : "mt-3"} text-[11.5px] text-text-muted`}>
        Entitlement by the Employment Act 1955 ({current.serviceYears} completed year{current.serviceYears === 1 ? "" : "s"} of service{joinDate ? `, joined ${joinDate.split("-").reverse().join("/")}` : " — no start date on the staff record"}), unless HR set the company&apos;s own figure. AL is earned month by month: each completed month of service gives 1/12 of the year&apos;s AL (under 2 years ≈ 0.67 day, 2–5 years 1 day, 5 years and more ≈ 1.33 days). MC is the whole year (14, 18 or 22 days by years of service); Hospitalisation Leave is up to 60 days a year in total, including the MC days used. Replacement Leave is separate and never taken from AL.
        {canEdit ? " Use Edit balance to key in leave taken before the system was used." : current.adjusted ? " Includes leave keyed in by HR." : " Leave taken before the system was used is keyed in by HR."}
      </div>
    </SectionCard>
  );
}
