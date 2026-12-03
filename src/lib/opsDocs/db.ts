import type { SupabaseClient } from "@supabase/supabase-js";

/** The Document Management tables are newer than the generated database types, so they are used through this plain client. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Loose = SupabaseClient<any, "public", any>;
export const loose = (c: unknown): Loose => c as Loose;

export type SourceRow = {
  id: string;
  company_id: string;
  document_id: string | null;
  source_kind: "quotation" | "invoice" | "other";
  doc_number: string | null;
  status: "extracted" | "reviewed" | "cancelled";
  data: import("./types").SourceData;
  raw_extracted: Record<string, unknown> | null;
  extraction_notes: ExtractionNotes | null;
  event_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ExtractionNotes = {
  read: boolean;
  model?: string | null;
  legibility?: string | null;
  issues?: string[];
  checks?: { name: string; ok: boolean; detail: string }[];
  companyWarning?: string | null;
  message?: string | null;
  filename?: string | null;
};

export type OrderRow = {
  id: string;
  company_id: string;
  kind: "eo" | "do";
  doc_number: string;
  source_id: string;
  parent_id: string | null;
  event_id: string | null;
  status: import("./types").DocStatus;
  version: number;
  data: import("./types").EoData | import("./types").DoData;
  synced_eo_version: number | null;
  is_copy: boolean;
  prepared_by: string | null;
  prepared_by_name: string | null;
  approved_by: string | null;
  approved_by_name: string | null;
  approved_at: string | null;
  issued_at: string | null;
  created_at: string;
  updated_at: string;
};

export type VersionRow = {
  id: string;
  order_id: string;
  company_id: string;
  version_no: number;
  action: string;
  status: string;
  data: Record<string, unknown>;
  changes: import("./types").Change[];
  remarks: string | null;
  changed_by: string | null;
  changed_by_name: string | null;
  changed_at: string;
};
