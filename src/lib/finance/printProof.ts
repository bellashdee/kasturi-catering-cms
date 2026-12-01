"use client";

import { getPaymentProofUrl } from "@/lib/finance/paymentProofActions";

export type ProofPrintDetails = {
  invoiceNumber: string;
  company?: string | null;
  customer?: string | null;
  paidDate?: string | null;
  method?: string | null;
  amount?: string | null;
  reference?: string | null;
  sentBy?: string | null;
  remarks?: string | null;
  status?: string | null;
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** Prints in a hidden frame on this page, so the print window opens straight away. */
function printInFrame(setup: (frame: HTMLIFrameElement) => void, waitForImage: boolean) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(frame);
  const fire = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch {
      /* ignored: handled by the caller's fallback */
    }
    setTimeout(() => frame.remove(), 60_000);
  };
  frame.onload = () => {
    if (!waitForImage) return void setTimeout(fire, 600);
    const img = frame.contentDocument?.querySelector("img");
    if (!img || img.complete) fire();
    else {
      img.onload = fire;
      img.onerror = fire;
    }
  };
  setup(frame);
}

/** The pages of a PDF as pictures (at most 6 pages), drawn in the browser. */
async function pdfPagesAsImages(blob: Blob): Promise<string[]> {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(await blob.arrayBuffer()));
  const out: string[] = [];
  for (let n = 1; n <= Math.min(pdf.numPages, 6); n++) {
    const page = await pdf.getPage(n);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) break;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, canvas } as unknown as Parameters<typeof page.render>[0]).promise;
    out.push(canvas.toDataURL("image/png"));
  }
  return out;
}

/**
 * Prints a payment proof: the payment details on top and the proof under them, for a picture (receipt / transfer slip photo)
 * and for a PDF alike (its pages are drawn as pictures; when that is not possible the PDF is printed as it is).
 */
export async function printPaymentProof(proofId: string, d: ProofPrintDetails): Promise<{ ok: boolean; error?: string }> {
  const r = await getPaymentProofUrl(proofId);
  if (!r.ok || !r.url) return { ok: false, error: r.error ?? "Could not open the proof file." };
  let blob: Blob;
  try {
    const res = await fetch(r.url);
    if (!res.ok) throw new Error();
    blob = await res.blob();
  } catch {
    // could not download it here: open it so it can be printed from the browser
    window.open(r.url, "_blank", "noopener");
    return { ok: true };
  }
  const fileUrl = URL.createObjectURL(blob);
  const type = blob.type || "";
  const isPdf = type.includes("pdf") || /\.pdf(\?|$)/i.test(r.url);

  // a PDF (e.g. an online-banking slip) is turned into pictures of its pages, so it prints like a photo: the payment details on top
  let pages: string[] = [];
  if (isPdf) {
    try {
      pages = await pdfPagesAsImages(blob);
    } catch {
      pages = [];
    }
    if (pages.length === 0) {
      printInFrame((f) => (f.src = fileUrl), false);
      return { ok: true };
    }
  } else if (!type.startsWith("image/")) {
    window.open(fileUrl, "_blank", "noopener");
    return { ok: true };
  } else {
    pages = [fileUrl];
  }

  const rows: [string, string | null | undefined][] = [
    ["Invoice No.", d.invoiceNumber],
    ["Company", d.company],
    ["Customer", d.customer],
    ["Payment date", d.paidDate],
    ["Method", d.method],
    ["Amount", d.amount],
    ["Reference", d.reference],
    ["Sent by", d.sentBy],
    ["Status", d.status],
    ["Remarks", d.remarks],
  ];
  const table = rows
    .filter(([, v]) => v && String(v).trim())
    .map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(String(v))}</td></tr>`)
    .join("");
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Payment proof ${esc(d.invoiceNumber)}</title>
<style>
@page{size:A4;margin:12mm}
body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0}
h1{font-size:16px;margin:0 0 8px}
table{border-collapse:collapse;font-size:12px;margin-bottom:10px}
th{text-align:left;padding:2px 14px 2px 0;color:#555;font-weight:600;vertical-align:top;white-space:nowrap}
td{padding:2px 0;white-space:pre-line}
img{display:block;max-width:100%;max-height:205mm;margin:0 auto;object-fit:contain}
img.next{max-height:270mm;page-break-before:always;break-before:page}
</style></head><body><h1>Payment proof</h1><table>${table}</table>${pages
    .map((src, i) => `<img src="${src}" alt="Payment proof${pages.length > 1 ? ` page ${i + 1}` : ""}"${i > 0 ? ' class="next"' : ""}>`)
    .join("")}</body></html>`;
  printInFrame((f) => (f.srcdoc = html), true);
  return { ok: true };
}
