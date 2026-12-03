"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cancelSource, deleteSource } from "@/lib/opsDocs/actions";
import { BTN, BTN_DANGER } from "./ui";

/** Edit / Cancel / Delete for one line of the Document Management list. (Save and Cancel Edit are on the page that Edit opens.) */
export function RowActions({ href, sourceId, status, canDelete }: { href: string; sourceId: string | null; status: string; canDelete: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const small = "!h-7 !px-2.5 !text-[12px]";

  async function run(kind: "cancel" | "delete") {
    if (!sourceId) return;
    const ok = window.confirm(kind === "delete" ? "Delete this uploaded document for good? This cannot be undone." : "Cancel this uploaded document? Its number can then be uploaded again.");
    if (!ok) return;
    setBusy(true);
    setErr(null);
    const res = kind === "delete" ? await deleteSource(sourceId) : await cancelSource(sourceId);
    setBusy(false);
    if (!res.ok) return setErr(res.error);
    router.refresh();
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex gap-1.5">
        <Link href={`${href}?edit=1`} className={`${BTN} ${small} inline-flex items-center`}>Edit</Link>
        {sourceId && status !== "cancelled" && <button type="button" disabled={busy} onClick={() => void run("cancel")} className={`${BTN} ${small}`}>Cancel</button>}
        {sourceId && canDelete && <button type="button" disabled={busy} onClick={() => void run("delete")} className={`${BTN_DANGER} ${small}`}>Delete</button>}
      </div>
      {err && <div className="max-w-[220px] text-[11px] text-danger">{err}</div>}
    </div>
  );
}
