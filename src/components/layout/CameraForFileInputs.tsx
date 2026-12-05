"use client";

import { useEffect } from "react";

/** A file box takes pictures when it has no accept list, or its list names images. */
function takesImages(input: HTMLInputElement): boolean {
  const accept = (input.getAttribute("accept") ?? "").toLowerCase();
  return accept.trim() === "" || accept.includes("image");
}

const BUTTON_CLASS =
  "mt-1.5 inline-flex h-10 items-center gap-2 rounded-lg border border-primary bg-surface px-3.5 text-[13.5px] font-semibold text-primary hover:bg-surface-alt print:hidden";
const ICON =
  '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/></svg>';

/**
 * Every place in the system where a photo can be uploaded (receipts, claims, proofs, certificates, wastage, QR codes ...) also gets a
 * "Take a photo with the camera" button: on a phone it opens the camera straight away. The photo goes into the page's own file box,
 * exactly as if it had been chosen from the gallery (for a box that takes several files, it is added to those already chosen), so each
 * page keeps working as written. Boxes for documents only (Excel, PDF) are left alone, and so are boxes that already offer the camera.
 */
export function CameraForFileInputs() {
  useEffect(() => {
    const enhance = (input: HTMLInputElement) => {
      if (input.dataset.cameraAdded || input.hasAttribute("capture") || input.disabled || !takesImages(input)) return;
      // a box that already sits beside its own camera button (the upload-and-read forms) needs no second one
      const near = input.closest("label")?.parentElement ?? input.parentElement;
      if (near?.querySelector("input[type=file][capture]") || input.closest("[data-no-camera]")) return;
      input.dataset.cameraAdded = "1";

      const camera = document.createElement("input");
      camera.type = "file";
      camera.accept = "image/*";
      camera.setAttribute("capture", "environment");
      camera.hidden = true;
      camera.dataset.cameraAdded = "1";
      camera.addEventListener("change", () => {
        const shot = camera.files?.[0];
        camera.value = "";
        if (!shot) return;
        const files = new DataTransfer();
        if (input.multiple) for (const f of Array.from(input.files ?? [])) files.items.add(f);
        files.items.add(shot);
        input.files = files.files;
        // the page's own onChange reads the file, as for one picked from the gallery
        input.dispatchEvent(new Event("change", { bubbles: true }));
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });

      const button = document.createElement("button");
      button.type = "button";
      button.className = BUTTON_CLASS;
      button.dataset.cameraButton = "1";
      button.innerHTML = `${ICON}<span>Take a photo with the camera</span>`;
      button.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        camera.click();
      });

      const wrap = document.createElement("div");
      wrap.dataset.cameraButton = "1";
      wrap.append(button, camera);
      const anchor = input.closest("label") ?? input;
      anchor.insertAdjacentElement("afterend", wrap);
    };

    const scan = () => document.querySelectorAll<HTMLInputElement>('input[type="file"]').forEach(enhance);
    scan();
    let timer = 0;
    const observer = new MutationObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(scan, 200);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, []);
  return null;
}
