import { brandFrom, type Brand, type OrderRow as LayoutOrder } from "./layout";
import { imageInfo } from "./image";
import { DEFAULT_CHOPS, DEFAULT_LOGOS, DEFAULT_STAMPS } from "./brandAssets";
import type { Loose, OrderRow, SourceRow, VersionRow } from "./db";

/** The letterhead of a company: its name, address, footer and logo (read from storage). Nothing is invented: a missing part stays empty. */
export async function loadBrand(supabase: Loose, companyId: string): Promise<Brand & { prefix: string; hasLogo: boolean; missing: string[] }> {
  const [{ data: company }, { data: s }] = await Promise.all([
    supabase.from("companies").select("name, legal_name, registration_no").eq("id", companyId).maybeSingle(),
    supabase.from("doc_company_settings").select("*").eq("company_id", companyId).maybeSingle(),
  ]);
  let logo = null;
  if (s?.logo_b64) {
    // a logo kept inside the settings row (the letterhead logos that were entered for the company)
    const bytes = new Uint8Array(Buffer.from(s.logo_b64 as string, "base64"));
    const info = imageInfo(bytes);
    if (info) logo = { bytes, ...info };
  }
  if (!logo && !s?.logo_path && DEFAULT_LOGOS[companyId]) {
    const bytes = new Uint8Array(Buffer.from(DEFAULT_LOGOS[companyId].b64, "base64"));
    const info = imageInfo(bytes);
    if (info) logo = { bytes, ...info };
  }
  if (!logo && s?.logo_path) {
    const { data: blob } = await supabase.storage.from("company-branding").download(s.logo_path as string);
    if (blob) {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const info = imageInfo(bytes);
      if (info) logo = { bytes, ...info };
    }
  }
  let stamp = null;
  const stampB64 = (s?.stamp_b64 as string | null) || DEFAULT_STAMPS[companyId]?.b64;
  if (stampB64) {
    const bytes = new Uint8Array(Buffer.from(stampB64, "base64"));
    const info = imageInfo(bytes);
    if (info) stamp = { bytes, ...info };
  }
  let chop = null;
  const chopB64 = DEFAULT_CHOPS[companyId]?.b64;
  if (chopB64) {
    const bytes = new Uint8Array(Buffer.from(chopB64, "base64"));
    const info = imageInfo(bytes);
    if (info) chop = { bytes, ...info };
  }
  const brand = brandFrom(
    { name: (company?.legal_name as string) || (company?.name as string) || "Company", registrationNo: (s?.registration_no as string) ?? (company?.registration_no as string) ?? null, address: s?.address, phone: s?.phone, email: s?.email, headerNote: s?.header_note, footerText: s?.footer_text },
    logo,
    stamp,
    chop,
  );
  const missing: string[] = [];
  if (!logo) missing.push("logo");
  if (!s?.address) missing.push("address");
  return { ...brand, prefix: (s?.prefix as string) ?? "", hasLogo: !!logo, missing };
}

export const toLayoutRow = (o: OrderRow): LayoutOrder => ({
  kind: o.kind,
  docNumber: o.doc_number,
  status: o.status,
  version: o.version,
  preparedByName: o.prepared_by_name,
  approvedByName: o.approved_by_name,
  approvedAt: o.approved_at,
  createdAt: o.created_at,
  data: o.data,
});

export type Bundle = {
  order: OrderRow;
  source: SourceRow | null;
  versions: VersionRow[];
  related: { id: string; kind: "eo" | "do"; doc_number: string; status: string; version: number; is_copy: boolean }[];
  event: { id: string; event_name: string; event_date: string } | null;
  companyName: string;
};

export async function getBundle(supabase: Loose, id: string): Promise<Bundle | null> {
  const { data: order } = await supabase.from("doc_orders").select("*").eq("id", id).maybeSingle();
  if (!order) return null;
  const o = order as OrderRow;
  const [{ data: source }, { data: versions }, { data: related }, { data: event }, { data: company }] = await Promise.all([
    supabase.from("doc_sources").select("*").eq("id", o.source_id).maybeSingle(),
    supabase.from("doc_versions").select("*").eq("order_id", id).order("version_no", { ascending: false }),
    supabase.from("doc_orders").select("id, kind, doc_number, status, version, is_copy").eq("source_id", o.source_id).neq("id", id).order("created_at"),
    o.event_id ? supabase.from("catering_events").select("id, event_name, event_date").eq("id", o.event_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("companies").select("name").eq("id", o.company_id).maybeSingle(),
  ]);
  return {
    order: o,
    source: (source as SourceRow) ?? null,
    versions: (versions ?? []) as VersionRow[],
    related: (related ?? []) as Bundle["related"],
    event: (event as Bundle["event"]) ?? null,
    companyName: (company?.name as string) ?? "",
  };
}
