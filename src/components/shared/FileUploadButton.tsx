"use client";

import { useRef } from "react";

/** The files that can be attached: PDF, photos / screenshots, Word, Excel, CSV. */
export const ANY_DOCUMENT_ACCEPT = "application/pdf,image/*,.heic,.doc,.docx,.xls,.xlsx,.csv,.txt";

/** A clear "Upload PDF / file" button (instead of the browser's small "Choose File" box), showing the chosen file with a way to remove it. */
export function FileUploadButton({
  file,
  onChange,
  label = "Upload PDF / file",
  accept = ANY_DOCUMENT_ACCEPT,
  disabled = false,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  label?: string;
  accept?: string;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2">
      <input ref={input} type="file" accept={accept} className="hidden" onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-primary bg-surface px-4 text-[13px] font-semibold text-primary hover:bg-primary/5 disabled:opacity-60"
      >
        <span aria-hidden="true">⬆</span>
        {file ? "Choose another file" : label}
      </button>
      {file ? (
        <span className="inline-flex max-w-full items-center gap-2 rounded-lg bg-surface-alt px-2.5 py-1.5 text-[12.5px] text-text">
          <span className="truncate">{file.name}</span>
          <span className="text-text-muted">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
          <button
            type="button"
            onClick={() => {
              onChange(null);
              if (input.current) input.current.value = "";
            }}
            className="font-bold text-danger"
            aria-label="Remove the file"
          >
            ✕
          </button>
        </span>
      ) : (
        <span className="text-[12px] text-text-muted">PDF, photo, Word or Excel</span>
      )}
    </div>
  );
}
