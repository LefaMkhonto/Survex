"use client";

import { useState } from "react";
import { Share2, Check } from "lucide-react";

export default function ShareStoreButton({
  businessId,
  businessName,
}: {
  businessId: string;
  businessName: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const url = `${window.location.origin}/browse/${businessId}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: businessName, url });
        return;
      } catch {
        // User cancelled the native share sheet, or it's unsupported for
        // this input — fall through to the clipboard copy below.
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable (e.g. insecure context) — nothing more
      // we can do here.
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className="inline-flex items-center gap-1.5 text-sm font-medium text-primary border border-primary/30 rounded-lg px-3 py-1.5 hover:bg-primary/5 transition-colors shrink-0"
    >
      {copied ? (
        <>
          <Check className="w-4 h-4" />
          Copied!
        </>
      ) : (
        <>
          <Share2 className="w-4 h-4" />
          Share your store
        </>
      )}
    </button>
  );
}
