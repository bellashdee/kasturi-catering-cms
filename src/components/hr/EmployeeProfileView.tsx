import Link from "next/link";
import { approverName, superiorsOf } from "@/lib/hr/superiors";
import { untyped } from "@/lib/kitchenPurchase/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import type { SessionContext } from "@/lib/auth";
import { OT_STATUS_LABEL } from "@/lib/hr/overtime";
import {
  getEmployeeBasicRate,
  getEmployeePrivateDetails,
  listLeaveForEmployee,
  listOvertimeForEmployee,
  listPayrollForEmployee,
  type EmployeeWithCompany,
} from "@/lib/hr/queries";
import {
  EMPLOYMENT_TYPE_LABEL,
  EMPLOYEE_STATUS_LABEL,
  PAYROLL_STATUS_LABEL,
  certificateUrgency,
  canManageStaffPrivateDetails,
  STAFF_LETTER_TYPES,
} from "@/lib/hr/constants";
import { likeExact } from "@/lib/pettyCash/people";
import { EditHistoryCard } from "@/components/hr/EditHistoryCards";
import { formatCurrency } from "@/lib/format";
import { dobFromIc } from "@/lib/hr/ic";
import { shortNameOf } from "@/lib/hr/shortName";
import { canUsePayrollCentre } from "@/lib/hr/payrollAccess";
import { StatusBadge } from "@/components/StatusBadge";
import { SectionCard, EmptyRow } from "@/components/dashboard/SectionCard";
import type { HrAccess } from "@/lib/hr/access";
import { CertificateList } from "@/components/hr/CertificateList";
import { LeaveItem } from "@/components/hr/LeaveItem";
import { ProbationPanel } from "@/components/hr/ProbationPanel";
import { StaffFilesCard, type StaffFileRow } from "@/components/hr/StaffFilesCard";
import { getProbationsForPerson } from "@/lib/hr/probationQueries";
import { todayInMalaysia } from "@/lib/format";
import { PrintButton } from "@/components/reports/PrintButton";
import { LeaveBalanceCard } from "@/components/hr/LeaveBalanceCard";
import { personJoinDate } from "@/lib/hr/leaveBalance";

const emptyField = (v: React.ReactNode) => v === null || v === undefined || v === "" || (typeof v === "string" && v.startsWith("Restricted"));

/** The details of a card laid out in a tidy grid: a small label over the value, the same on every card of the page. */
function Fields({ cols = 2, children }: { cols?: 2 | 3; children: React.ReactNode }) {
  return <dl className={`grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 ${cols === 3 ? "lg:grid-cols-3 print:grid-cols-3" : "print:grid-cols-2"} print:gap-y-2.5`}>{children}</dl>;
}

function Field({ label, value, wide, wide2 }: { label: string; value: React.ReactNode; wide?: boolean; wide2?: boolean }) {
  const empty = emptyField(value);
  return (
    <div className={wide ? "col-span-full" : wide2 ? "sm:col-span-2 print:col-span-2" : ""}>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">{label}</dt>
      <dd className={`mt-0.5 break-words text-[14px] leading-snug ${empty ? "text-text-muted" : "font-semibold text-text"}`}>{empty ? (typeof value === "string" && value ? value : "—") : value}</dd>
    </div>
  );
}

/**
 * Everything about one staff member: the staff information, documents and certificates, leave, overtime and (only for the people who may
 * see payroll) payroll. It is the profile page of the HR section and also the "My Profile" page of every staff member.
 */
export async function EmployeeProfileView({
  employee,
  access,
  session,
  supabase,
  query,
  backHref,
  showHistory = false,
  hideLeaveAndOt = false,
}: {
  employee: EmployeeWithCompany;
  access: HrAccess;
  session: SessionContext;
  supabase: SupabaseClient<Database>;
  /** My Details: the Leave and Overtime lists are left out (they have their own tabs, Leave Form and OT Form) */
  hideLeaveAndOt?: boolean;
  query: string;
  /** a link back to the Employee Database (left out on My Profile) */
  backHref?: string;
  /** the edit history (who changed which detail): read on the HR staff page by Madam Penny and Nabilah only */
  showHistory?: boolean;
}) {
  const id = employee.id;
  const canSeePrivate = canManageStaffPrivateDetails(session.role);
  const isAdmin = access.isAdminOf(employee.company_id);
  // a person sees (and changes) their own bank, KWSP, SOCSO and tax numbers; the salary stays with the admins
  const isOwn = access.ownEmployeeIds.has(employee.id);
  const canSeeOwnPrivate = canSeePrivate || isOwn;
  const today = todayInMalaysia();
  // Everything that needs only this staff record is asked at the same time (not one after another), so the profile opens faster;
  // what needs the person's other records (the same name in another company) follows in a second round, also all at once.
  const [canSeePayroll, { data: privacyRestricted }, { data: sameName }, { data: leaveApprover }, superiors, leave, overtime, privateDetails] = await Promise.all([
    canUsePayrollCentre(supabase),
    // an admin marked "no staff privacy" (e.g. Ms. Syaza) does not see another staff member's personal details
    supabase.rpc("user_privacy_restricted" as never),
    // the same person can have a staff record in each company he or she works for: all of them are shown together
    supabase.from("employees").select("*, companies(name)").ilike("full_name", likeExact(employee.full_name)).order("created_at"),
    // the superior of this staff member (or a Super Admin; without a superior, the leave approvers) approves the leave
    untyped(supabase).rpc("user_can_decide_staff_request", { target_employee_id: id, request_kind: "leave" }),
    superiorsOf(supabase, [id]),
    listLeaveForEmployee(supabase, id),
    listOvertimeForEmployee(supabase, id),
    canSeeOwnPrivate ? getEmployeePrivateDetails(supabase, id) : Promise.resolve(null),
  ]);
  const hidePersonal = privacyRestricted === true && !isOwn;
  const records = (sameName ?? []).filter((r) => r.id === employee.id || access.canSee(r));
  const recordIds = records.map((r) => r.id);
  const personIds = recordIds.length > 0 ? recordIds : [id];
  const leaveApproverName = approverName("leave", superiors.get(id));
  const [{ probations, probationCompanies }, { data: fileRows }, { data: allCertificates }, payroll, basicRate] = await Promise.all([
    // the probation belongs to the person (one record), whichever company's staff record is open; only the admins see it
    (async () => {
      if (!isAdmin) return { probations: [] as Awaited<ReturnType<typeof getProbationsForPerson>>, probationCompanies: null };
      const list = await getProbationsForPerson(supabase, personIds, today);
      const { data } = await supabase.from("companies").select("id, name, legal_name").in("id", Array.from(new Set([employee.company_id, ...list.map((p) => p.probation.company_id)])));
      return { probations: list, probationCompanies: data };
    })(),
    // the letters and papers kept for this person (the database only returns them to a Super Admin and to the person themself)
    supabase
      .from("employee_files")
      .select("id, kind, title, issued_date, original_filename, created_at, companies(name)")
      .in("employee_id", personIds)
      .order("issued_date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase.from("employee_certificates").select("*").in("employee_id", personIds).order("expiry_date", { ascending: true }),
    canSeePayroll ? listPayrollForEmployee(supabase, id) : Promise.resolve([]),
    // the salary is shown only to Ms. Penny Chan and Ms. Nabilah (the database returns nothing to anyone else, not even to the staff member)
    canSeePayroll ? getEmployeeBasicRate(supabase, id) : Promise.resolve(null),
  ]);
  const companyOf = (companyId: string) => probationCompanies?.find((c) => c.id === companyId);
  const staffFiles: StaffFileRow[] = (fileRows ?? []).map((f) => ({ id: f.id, kind: f.kind, title: f.title, issued_date: f.issued_date, original_filename: f.original_filename, company: f.companies?.name ?? "" }));

  // the AL / MC balance belongs to the person: the leave of every company record of the same person counts together
  const { data: personLeave } = recordIds.length > 1 ? await supabase.from("leave_requests").select("*").in("employee_id", recordIds) : { data: null };

  const restricted = "Restricted (Admin only)";
  const priv = <T,>(v: T): T | string => (hidePersonal ? "Private" : v);
  // the date of birth written on the staff record; for a Malaysian IC number it is also known from the number itself
  const dobText = employee.date_of_birth || dobFromIc(employee.ic_passport_no) || "—";
  const kwspValue = !canSeeOwnPrivate ? restricted : privateDetails?.epf_no || "—";
  const toItem = (c: NonNullable<typeof allCertificates>[number]) => ({
    id: c.id,
    companyId: c.company_id,
    certType: c.cert_type,
    certName: c.cert_name,
    certNumber: c.cert_number,
    issuedDate: c.issued_date,
    expiryDate: c.expiry_date,
    documentId: c.document_id,
    urgency: certificateUrgency(c.expiry_date),
  });
  const letters = (allCertificates ?? []).filter((c) => STAFF_LETTER_TYPES.includes(c.cert_type));
  const documents = (allCertificates ?? []).filter((c) => !STAFF_LETTER_TYPES.includes(c.cert_type));

  return (
    <div className="flex flex-col gap-5 print:gap-3">
      <div className="hidden items-end justify-between border-b border-border pb-2 print:flex">
        <div className="text-[15px] font-extrabold uppercase tracking-wide text-text">Staff Information</div>
        <div className="text-[12px] text-text-secondary">{`${employee.companies?.name ?? ""} · Printed ${today}`}</div>
      </div>
      <div className="flex items-start justify-between">
        <div>
          {backHref && (
            <Link href={backHref} className="text-[12.5px] font-semibold text-text-secondary print:hidden">
              ← Back to Employee Database
            </Link>
          )}
          <div className={`${backHref ? "mt-2 " : ""}flex items-center gap-3`}>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-base font-bold text-white">
              {employee.full_name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="text-[20px] font-extrabold text-text">{employee.full_name}</div>
              <div className="text-[13px] text-text-secondary">
                {employee.position || "—"} · {employee.department || "—"} · {employee.companies?.name}
              </div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge tone={employee.status === "active" ? "success" : employee.status === "terminated" ? "danger" : "neutral"}>
            {EMPLOYEE_STATUS_LABEL[employee.status] ?? employee.status}
          </StatusBadge>
          <div className="flex items-center gap-2 print:hidden">
            <PrintButton />
            {isAdmin && (
              <Link href={`/hr/${id}/edit${query}`} className="rounded-lg border border-border-strong bg-surface px-4 py-2 text-[13px] font-semibold text-text">
                Edit
              </Link>
            )}
            {!isAdmin && isOwn && (
              <Link href={`/profile/edit?record=${id}`} className="rounded-lg bg-primary px-4 py-2 text-[13px] font-semibold text-white">
                Edit my details
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 print:grid-cols-2 print:gap-3 lg:grid-cols-2">
        <div className="lg:col-span-2 print:col-span-2">
          <SectionCard title="General">
            <Fields cols={3}>
              <Field label="Employee No." value={employee.employee_no} />
              <Field label="Name" value={employee.full_name} wide2 />
              <Field label="I/C No." value={priv(employee.ic_passport_no)} />
              <Field label="Old I/C No." value={priv(employee.old_ic_no)} />
              <Field label="Passport No." value={priv(employee.passport_no)} />
              <Field label="Date of Birth" value={priv(dobText === "—" ? null : dobText)} />
              <Field label="Nationality" value={employee.nationality} />
              <Field label="Gender" value={employee.gender} />
              <Field label="Race" value={employee.race} />
              <Field label="Religion" value={employee.religion} />
              <Field label="Marital Status" value={priv(employee.marital_status)} />
              <Field label="Short Name" value={shortNameOf(employee.full_name, employee.short_name)} />
              <Field label="Mobile No." value={employee.phone} />
              <Field label="Phone No." value={priv(employee.home_phone)} />
              <Field label="Email" value={employee.email} />
              <Field label="Address" value={priv(employee.address_line)} wide />
              <Field label="City" value={priv(employee.address_city)} />
              <Field label="State" value={priv(employee.address_state)} />
              <Field label="Postcode" value={priv(employee.address_postcode)} />
            </Fields>
          </SectionCard>
        </div>

        <SectionCard title="Permanent Address">
          <Fields>
            <Field label="Address" value={priv(employee.perm_address_line)} wide />
            <Field label="City" value={priv(employee.perm_city)} />
            <Field label="State" value={priv(employee.perm_state)} />
            <Field label="Postcode" value={priv(employee.perm_postcode)} />
          </Fields>
        </SectionCard>

        <SectionCard title="Emergency Contact">
          <Fields>
            <Field label="Name" value={priv(employee.emergency_name)} wide />
            <Field label="Phone No." value={priv(employee.emergency_phone)} />
            <Field label="Relationship" value={priv(employee.emergency_relationship)} />
          </Fields>
        </SectionCard>

        <SectionCard title="Spouse">
          <Fields>
            <Field label="Name" value={priv(employee.spouse_name)} wide />
            <Field label="I/C No." value={priv(employee.spouse_ic_no)} />
            <Field label="Working?" value={priv(employee.spouse_working === null || employee.spouse_working === undefined ? null : employee.spouse_working ? "Yes" : "No")} />
            <Field label="No. of Children" value={priv(employee.children_count)} />
            <Field label="Child Relief" value={priv(employee.child_relief != null ? Number(employee.child_relief).toFixed(2) : null)} />
          </Fields>
        </SectionCard>

        <SectionCard noPrint title="Payroll Information">
          <Fields>
            <Field label="Branch" value={employee.branch} />
            <Field label="Department" value={employee.department} />
            <Field label="Job Title" value={employee.position} />
            <Field label="Job Level" value={employee.job_level} />
            <Field label="Date Joined" value={employee.join_date} />
            <Field label="Date Confirmed" value={employee.date_confirmed} />
            <Field label="Date Promoted" value={employee.date_promoted} />
            <Field label="Date Resigned" value={employee.resign_date} />
            <Field label="Employment Type" value={EMPLOYMENT_TYPE_LABEL[employee.employment_type] ?? employee.employment_type} />
            <Field label="Weekly Off Day" value={(employee.off_days ?? []).length ? (employee.off_days ?? []).map((d) => ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d]).join(", ") : null} />
            <Field label="Status" value={EMPLOYEE_STATUS_LABEL[employee.status] ?? employee.status} />
            {canSeePayroll && <Field label="Basic Rate" value={basicRate != null ? formatCurrency(basicRate) : null} />}
            <Field label="Pay Basis" value={!canSeePrivate ? restricted : privateDetails?.pay_basis} />
            <Field label="Payment Mode" value={!canSeePrivate ? restricted : privateDetails?.payment_mode} />
          </Fields>
        </SectionCard>

        <SectionCard title="Accounts Related">
          <Fields>
            <Field label="EPF (KWSP) No." value={kwspValue === "—" ? null : kwspValue} />
            <Field label="SOCSO No." value={!canSeeOwnPrivate ? restricted : privateDetails?.socso_no} />
            <Field label="Tax No." value={!canSeeOwnPrivate ? restricted : privateDetails?.tax_no} />
            <Field label="Tax Branch" value={!canSeeOwnPrivate ? restricted : privateDetails?.tax_branch} />
          </Fields>
        </SectionCard>

        <SectionCard title="Bank">
          <Fields>
            <Field label="Bank Name" value={!canSeeOwnPrivate ? restricted : privateDetails?.bank_name} />
            <Field label="A/C No." value={!canSeeOwnPrivate ? restricted : privateDetails?.bank_account_no} />
            <Field label="Bank ID" value={!canSeeOwnPrivate ? restricted : privateDetails?.bank_id} />
            <Field label="Branch Code" value={!canSeeOwnPrivate ? restricted : privateDetails?.bank_branch_code} />
          </Fields>
        </SectionCard>

        <SectionCard noPrint title="Education Background">
          {employee.education_background ? <p className="whitespace-pre-line text-[14px] text-text">{employee.education_background}</p> : <EmptyRow text="Not filled in yet." />}
        </SectionCard>

        <SectionCard noPrint title="Working Experience">
          {employee.working_experience ? <p className="whitespace-pre-line text-[14px] text-text">{employee.working_experience}</p> : <EmptyRow text="Not filled in yet." />}
        </SectionCard>

        {isAdmin &&
          (probations.length > 0 ? probations : [null]).map((item, index) => {
            const companyId = item?.probation.company_id ?? employee.company_id;
            const company = companyOf(companyId);
            return (
              <div key={item?.probation.id ?? "new"} className="lg:col-span-2 print:hidden">
                <SectionCard title={probations.length > 1 ? `Probation - ${company?.name ?? ""}` : "Probation"}>
                  <ProbationPanel
                    employeeId={item?.probation.employee_id ?? id}
                    companyId={companyId}
                    companyName={company?.legal_name ?? company?.name ?? ""}
                    employeeName={employee.full_name}
                    probation={item?.probation ?? null}
                    events={item?.events ?? []}
                    status={item?.status ?? null}
                    userId={session.userId}
                    today={today}
                    anchor={index === 0}
                  />
                </SectionCard>
              </div>
            );
          })}

        {(isAdmin || staffFiles.length > 0) && (
          <div className="lg:col-span-2 print:hidden">
            <SectionCard title="Letters & Documents (HR Record)">
              <StaffFilesCard employeeId={id} files={staffFiles} canManage={isAdmin} />
            </SectionCard>
          </div>
        )}

        <SectionCard
          noPrint
          title="Staff Documents & Certificates"
          action={isAdmin ? <Link href={`/hr/${id}/certificates/new${query}`} className="text-[12.5px] font-semibold text-primary">+ Upload</Link> : undefined}
        >
          {documents.length === 0 ? <EmptyRow text="No certificates on file yet." /> : <CertificateList canEdit={isAdmin} items={documents.map(toItem)} />}
        </SectionCard>

        <SectionCard
          noPrint
          title="Warning Letters & Notices"
          action={isAdmin ? <Link href={`/hr/${id}/certificates/new${query}`} className="text-[12.5px] font-semibold text-primary">+ Add letter</Link> : undefined}
        >
          {letters.length === 0 ? <EmptyRow text="No warning letter or notice on file." /> : <CertificateList canEdit={isAdmin} items={letters.map(toItem)} />}
        </SectionCard>

        <SectionCard noPrint title="All Company Information">
          <div className="-mx-5 -mb-5 divide-y divide-border">
            {records.map((r) => (
              <div key={r.id} className="px-5 py-3.5 text-[13.5px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-text">{r.companies?.name ?? "—"}</div>
                  <div className="flex items-center gap-2">
                    <StatusBadge tone={r.status === "active" ? "success" : r.status === "terminated" ? "danger" : "neutral"}>{EMPLOYEE_STATUS_LABEL[r.status] ?? r.status}</StatusBadge>
                    {r.id !== employee.id && access.canSee(r) && (
                      <Link href={`/hr/${r.id}${query}`} className="text-[12.5px] font-semibold text-primary hover:underline print:hidden">Open record →</Link>
                    )}
                  </div>
                </div>
                <div className="mt-1 grid grid-cols-2 gap-x-4 gap-y-0.5 text-[13px] text-text-secondary">
                  <span>{`Position: ${r.position || "—"}`}</span>
                  <span>{`Department: ${r.department || "—"}`}</span>
                  <span>{`Type: ${EMPLOYMENT_TYPE_LABEL[r.employment_type] ?? r.employment_type}`}</span>
                  <span>{`Start date: ${r.join_date || "—"}`}</span>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <LeaveBalanceCard employeeId={id} joinDate={personJoinDate(records.map((r) => r.join_date))} leave={personLeave ?? leave} supabase={supabase} claimHoursHref={backHref ? "/hr/claim-hours" : "/profile/claim-hours"} />

        {!hideLeaveAndOt && (
          <>
            <SectionCard noPrint title="Leave" action={<Link href={`/hr/${id}/leave/new${query}`} className="text-[12.5px] font-semibold text-primary">+ Request</Link>}>
              {leave.length === 0 ? (
                <EmptyRow text="No leave requests yet." />
              ) : (
                <div className="-mx-5 -mb-5 divide-y divide-border">
                  {leave.slice(0, 5).map((l) => (
                    <LeaveItem
                      key={l.id}
                      compact
                      canDecide={leaveApprover === true && !access.ownEmployeeIds.has(employee.id)}
                      canChange={access.isAdminOf(employee.company_id) || (access.ownEmployeeIds.has(employee.id) && l.status === "pending")}
                      leave={{ id: l.id, employeeId: l.employee_id, leaveType: l.leave_type, leaveTypeOther: l.leave_type_other, startDate: l.start_date, endDate: l.end_date, days: Number(l.days), reason: l.reason, status: l.status, documentId: l.document_id, approvalText: l.status === "pending" ? `Approval by: ${leaveApproverName}` : null }}
                    />
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard noPrint title="Overtime" action={<Link href={`/hr/overtime/new?employee=${id}`} className="text-[12.5px] font-semibold text-primary">+ OT Form</Link>}>
              {overtime.length === 0 ? (
                <EmptyRow text="No overtime logged yet." />
              ) : (
                <div className="-mx-5 -mb-5 divide-y divide-border">
                  {overtime.slice(0, 5).map((o) => (
                    <Link key={o.id} href={`/hr/overtime/${o.id}`} className="flex items-center justify-between px-5 py-3 hover:bg-bg">
                      <div>
                        <div className="text-[13px] font-semibold text-text">{o.work_date}</div>
                        <div className="text-xs text-text-muted">{o.reason || "No reason given"} · {OT_STATUS_LABEL[o.status] ?? o.status}</div>
                      </div>
                      <div className="text-[13px] font-bold text-text">{o.hours}h</div>
                    </Link>
                  ))}
                </div>
              )}
            </SectionCard>
          </>
        )}

        {isAdmin && showHistory && (
          <div className="lg:col-span-2 print:hidden">
            <EditHistoryCard employeeIds={recordIds} />
          </div>
        )}

        {canSeePayroll && (
        <SectionCard noPrint title="Payroll" action={<Link href={`/hr/${id}/payroll/new${query}`} className="text-[12.5px] font-semibold text-primary">+ Add Record</Link>}>
          {payroll.length === 0 ? (
            <EmptyRow text="No payroll records yet." />
          ) : (
            <div className="-mx-5 -mb-5 divide-y divide-border">
              {payroll.slice(0, 5).map((p) => (
                <div key={p.id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <div className="text-[13px] font-semibold text-text">{p.pay_period_start} → {p.pay_period_end}</div>
                    <div className="text-xs text-text-muted">Net {formatCurrency(p.net_pay)}</div>
                  </div>
                  <StatusBadge tone={p.status === "paid" ? "success" : "neutral"}>
                    {PAYROLL_STATUS_LABEL[p.status] ?? p.status}
                  </StatusBadge>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
        )}
      </div>
    </div>
  );
}
