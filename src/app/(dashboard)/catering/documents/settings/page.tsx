import { CATERING_COMPANY_IDS } from "@/lib/cateringCompanies";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { loose } from "@/lib/opsDocs/db";
import { CateringSubNav } from "@/components/catering/CateringSubNav";
import { SectionCard, EmptyRow } from "@/components/dashboard/SectionCard";
import { BrandingForm } from "@/components/opsDocs/BrandingForm";

export const dynamic = "force-dynamic";

/** The letterhead of each company (logo, address, document code, footer): only for the admin of that company. */
export default async function DocumentSettingsPage() {
  const session = await getSessionContext();
  if (!session) redirect("/login");
  const supabase = loose(await createClient());
  const { data: adminIds } = await supabase.rpc("user_admin_company_ids");
  const ids = ((Array.isArray(adminIds) ? adminIds : []) as string[]).filter((id) => CATERING_COMPANY_IDS.includes(id)); // catering companies only
  const [{ data: companies }, { data: settings }] = await Promise.all([
    supabase.from("companies").select("id, name, legal_name, registration_no").in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]).order("name"),
    supabase.from("doc_company_settings").select("*").in("company_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]),
  ]);
  const byCompany = new Map(((settings ?? []) as { company_id: string }[]).map((s) => [s.company_id, s as Record<string, string | null>]));
  const rows = await Promise.all(
    ((companies ?? []) as { id: string; name: string; legal_name: string | null; registration_no: string | null }[]).map(async (c) => {
      const s = byCompany.get(c.id);
      let logoUrl: string | null = null;
      if (s?.logo_path) {
        const { data } = await supabase.storage.from("company-branding").createSignedUrl(s.logo_path, 3600);
        logoUrl = data?.signedUrl ?? null;
      }
      return { companyId: c.id, name: c.legal_name || c.name, prefix: s?.prefix ?? "", registrationNo: s?.registration_no ?? c.registration_no ?? "", address: s?.address ?? "", phone: s?.phone ?? "", email: s?.email ?? "", headerNote: s?.header_note ?? "", footerText: s?.footer_text ?? "", logoPath: s?.logo_path ?? null, logoUrl };
    }),
  );
  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/catering/documents" className="text-[13px] font-semibold text-primary hover:underline">← Document Management</Link>
        <h1 className="mt-1 text-[22px] font-extrabold text-text">Company letterhead</h1>
        <p className="mt-0.5 text-[13px] text-text-secondary">Each company has its own logo, address, footer and document numbers. They are printed on every Event Order and Delivery Order of that company.</p>
      </div>
      <div className="print:hidden"><CateringSubNav /></div>
      {rows.length === 0 ? <EmptyRow text="Only the admin of a company can change its letterhead." /> : rows.map((r) => <SectionCard key={r.companyId} title={r.name}><BrandingForm v={r} /></SectionCard>)}
    </div>
  );
}
