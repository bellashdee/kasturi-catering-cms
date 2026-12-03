import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { loose } from "@/lib/opsDocs/db";
import type { OrderRow, VersionRow } from "@/lib/opsDocs/db";
import { layoutFor } from "@/lib/opsDocs/layout";
import { loadBrand, toLayoutRow } from "@/lib/opsDocs/queries";
import { buildDocx } from "@/lib/opsDocs/docx";
import { buildPdf } from "@/lib/opsDocs/pdf";
import { buildXlsx } from "@/lib/opsDocs/xlsx";

export const runtime = "nodejs";

const TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
} as const;

/** Download a document as PDF, Word (.docx) or Excel (.xlsx): GET /api/ops-documents/<id>/export?format=docx[&version=3] */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionContext();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { id } = await params;
  const url = new URL(request.url);
  const format = url.searchParams.get("format") as keyof typeof TYPES | null;
  if (!format || !(format in TYPES)) return NextResponse.json({ error: "Choose pdf, docx or xlsx." }, { status: 400 });

  const supabase = loose(await createClient());
  const { data } = await supabase.from("doc_orders").select("*").eq("id", id).maybeSingle();
  if (!data) return NextResponse.json({ error: "This document was not found." }, { status: 404 });
  let order = data as OrderRow;

  // an earlier version of the document, exactly as it was
  const wanted = Number(url.searchParams.get("version"));
  if (Number.isInteger(wanted) && wanted > 0 && wanted !== order.version) {
    const { data: v } = await supabase.from("doc_versions").select("*").eq("order_id", id).eq("version_no", wanted).maybeSingle();
    if (!v) return NextResponse.json({ error: "That version was not found." }, { status: 404 });
    const ver = v as VersionRow;
    order = { ...order, data: ver.data as OrderRow["data"], version: ver.version_no, status: ver.status as OrderRow["status"] };
  }

  const brand = await loadBrand(supabase, order.company_id);
  const layout = layoutFor(toLayoutRow(order), brand);
  const bytes = format === "docx" ? buildDocx(layout) : format === "xlsx" ? buildXlsx(layout) : buildPdf(layout);
  const name = `${layout.filename}${wanted ? `-v${order.version}` : ""}.${format}`;
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": TYPES[format],
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
