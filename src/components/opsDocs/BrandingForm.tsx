"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { saveCompanyBranding } from "@/lib/opsDocs/actions";
import { AREA, BTN_PRIMARY, INPUT, LABEL } from "./ui";

export type BrandingValues = { companyId: string; name: string; prefix: string; registrationNo: string; address: string; phone: string; email: string; headerNote: string; footerText: string; logoPath: string | null; logoUrl: string | null };

/** The letterhead of one company: logo, address, document code and footer. Each company keeps its own. */
export function BrandingForm({ v }: { v: BrandingValues }) {
  const router = useRouter();
  const [f, setF] = useState(v);
  const [logoPath, setLogoPath] = useState<string | null | undefined>(undefined);
  const [preview, setPreview] = useState<string | null>(v.logoUrl);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: keyof BrandingValues, val: string) => setF((x) => ({ ...x, [k]: val }));

  async function pickLogo(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(png|jpeg)$/.test(file.type)) return setMsg({ ok: false, text: "The logo must be a PNG or JPG picture." });
    if (file.size > 2 * 1024 * 1024) return setMsg({ ok: false, text: "The logo is bigger than 2 MB." });
    setBusy(true);
    setMsg(null);
    const path = `${v.companyId}/logo-${Date.now()}.${file.type === "image/png" ? "png" : "jpg"}`;
    const { error } = await createClient().storage.from("company-branding").upload(path, file, { contentType: file.type });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: "The logo could not be uploaded. Only a company admin can do this." });
    setLogoPath(path);
    setPreview(URL.createObjectURL(file));
  }

  async function save() {
    setBusy(true);
    setMsg(null);
    const r = await saveCompanyBranding({ companyId: v.companyId, prefix: f.prefix, registrationNo: f.registrationNo, address: f.address, phone: f.phone, email: f.email, headerNote: f.headerNote, footerText: f.footerText, logoPath });
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: r.error });
    setMsg({ ok: true, text: "Saved. New and reprinted documents use this letterhead." });
    router.refresh();
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="flex items-center gap-4 md:col-span-2">
        <div className="flex h-20 w-48 items-center justify-center rounded-lg border border-dashed border-border-strong bg-surface-alt text-[12px] text-text-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview ? <img src={preview} alt={`${v.name} logo`} className="max-h-16 max-w-44 object-contain" /> : "No logo yet"}
        </div>
        <label className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-border-strong bg-surface px-3.5 text-[13px] font-semibold text-text hover:bg-surface-alt">
          {preview ? "Change logo" : "Upload logo"} (PNG / JPG)
          <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => void pickLogo(e.target.files?.[0])} />
        </label>
      </div>
      <label className={LABEL}>Document code (used in the numbers, e.g. KI → EO-KI2612/001)<input value={f.prefix} maxLength={4} onChange={(e) => set("prefix", e.target.value.toUpperCase())} className={INPUT} /></label>
      <label className={LABEL}>Company registration no.<input value={f.registrationNo} onChange={(e) => set("registrationNo", e.target.value)} className={INPUT} /></label>
      <label className={`${LABEL} md:col-span-2`}>Company address (printed in the document header)<textarea rows={3} value={f.address} onChange={(e) => set("address", e.target.value)} className={AREA} /></label>
      <label className={LABEL}>Telephone<input value={f.phone} onChange={(e) => set("phone", e.target.value)} className={INPUT} /></label>
      <label className={LABEL}>Email<input value={f.email} onChange={(e) => set("email", e.target.value)} className={INPUT} /></label>
      <label className={`${LABEL} md:col-span-2`}>Extra header line (optional, e.g. halal certificate no.)<input value={f.headerNote} onChange={(e) => set("headerNote", e.target.value)} className={INPUT} /></label>
      <label className={`${LABEL} md:col-span-2`}>Footer text (printed at the bottom of every page)<input value={f.footerText} onChange={(e) => set("footerText", e.target.value)} className={INPUT} /></label>
      {msg && <div role="alert" className={`rounded-lg border px-3 py-2 text-[13px] md:col-span-2 ${msg.ok ? "border-success/30 bg-success-bg text-success" : "border-danger/30 bg-danger-bg text-danger"}`}>{msg.text}</div>}
      <div className="md:col-span-2"><button type="button" disabled={busy} onClick={() => void save()} className={BTN_PRIMARY}>{busy ? "Saving…" : "Save letterhead"}</button></div>
    </div>
  );
}
