import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { canAccessModule } from "@/lib/modules";
import { canOpenSection } from "@/lib/sections";
import { loadEventSummary } from "@/lib/catering/eventSummary";
import { buildEventSummaryXlsx } from "@/lib/catering/eventSummaryXlsx";

export const runtime = "nodejs";

/**
 * Event Summary as an Excel file: GET /api/event-summary/export?company=&month=&status=&q=
 * The same list as the page (same company, month, status and search), so its rows, letterhead and Total Revenue are the page's.
 */
export async function GET(request: Request) {
  const session = await getSessionContext();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  if (!canAccessModule(session.allowedModules, "catering") || !canOpenSection(session.allowedSections, "catering:event-summary")) {
    return NextResponse.json({ error: "You cannot open the Event Summary." }, { status: 403 });
  }
  const url = new URL(request.url);
  const param = (k: string) => url.searchParams.get(k) ?? undefined;
  const supabase = await createClient();
  const summary = await loadEventSummary(supabase, session, { company: param("company"), month: param("month"), status: param("status"), q: param("q") });
  if (!summary.allowed) return NextResponse.json({ error: "The Event Summary shows revenue: only Finance / Admin users and the Quotation Request Inbox people can open it." }, { status: 403 });

  const bytes = buildEventSummaryXlsx({ letterhead: summary.letterhead, monthLabel: summary.monthLabel, lines: summary.lines, total: summary.total });
  const file = `Event Summary ${summary.monthLabel} ${summary.scopeLabel}`.replace(/[^A-Za-z0-9 ]+/g, "").trim().replace(/\s+/g, "-");
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${file}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
