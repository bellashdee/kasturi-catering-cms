import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { loose } from "@/lib/opsDocs/db";
import { layoutFor } from "@/lib/opsDocs/layout";
import { getBundle, loadBrand, toLayoutRow } from "@/lib/opsDocs/queries";
import { OpsDocumentView } from "@/components/opsDocs/OpsDocumentView";
import { PrintToolbar } from "@/components/opsDocs/PrintToolbar";

export const dynamic = "force-dynamic";

/** The print / preview page of an Event Order or Delivery Order: A4, the letterhead on every page, page numbers at the bottom. */
export default async function PrintOrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ auto?: string }> }) {
  const session = await getSessionContext();
  if (!session) redirect("/login");
  const { id } = await params;
  const { auto } = await searchParams;
  const supabase = loose(await createClient());
  const bundle = await getBundle(supabase, id);
  if (!bundle) notFound();
  const brand = await loadBrand(supabase, bundle.order.company_id);
  const doc = layoutFor(toLayoutRow(bundle.order), brand);
  return (
    <div className="min-h-screen bg-gray-100 print:bg-white">
      <style>{`
        @page { size: A4; margin: 12mm 12mm 16mm 12mm; @bottom-center { content: "${doc.number} | Page " counter(page) " of " counter(pages); font: 9px Arial, sans-serif; color: #4b5563; } }
        @media print { html, body { background: #fff !important; } .ops-sheet { box-shadow: none !important; border: 0 !important; padding: 0 !important; max-width: none !important; } }
      `}</style>
      <PrintToolbar id={id} auto={auto === "1"} number={doc.number} />
      <div className="p-4 print:p-0">
        <OpsDocumentView doc={doc} forPrint />
      </div>
    </div>
  );
}
