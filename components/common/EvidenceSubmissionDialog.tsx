"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type ExistingEvidence = {
  id: string;
  submitterRole: "buyer" | "seller";
  description: string | null;
  filePaths: string[];
  signedUrls: string[];
  createdAt: string;
  isOwn: boolean;
};

type Props = {
  escrowTransactionId: string;
  submitterRole: "buyer" | "seller";
  onSubmitted?: () => void;
};

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"].join(",");

function isPdf(path: string) {
  return path.toLowerCase().endsWith(".pdf");
}

export default function EvidenceSubmissionDialog({ escrowTransactionId, submitterRole, onSubmitted }: Props) {
  const [open, setOpen] = useState(false);
  const [existing, setExisting] = useState<ExistingEvidence[]>([]);
  const [loadingExisting, setLoadingExisting] = useState(false);

  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch existing evidence whenever the dialog opens
  useEffect(() => {
    if (!open) return;
    setLoadingExisting(true);
    fetch(`/api/disputes/evidence?escrowTransactionId=${escrowTransactionId}`)
      .then((r) => r.json())
      .then((data) => setExisting(data.evidence ?? []))
      .catch(() => setExisting([]))
      .finally(() => setLoadingExisting(false));
  }, [open, escrowTransactionId]);

  const ownSubmissions = existing.filter((e) => e.isOwn);
  const hasOwn = ownSubmissions.length > 0;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    const valid = selected.filter((f) => {
      return (f.type.startsWith("image/") || f.type === "application/pdf") && f.size <= 10 * 1024 * 1024;
    });
    if (valid.length !== selected.length) {
      setError("Some files were skipped — only images and PDFs under 10 MB are accepted.");
    } else {
      setError("");
    }
    setFiles((prev) => [...prev, ...valid]);
  };

  const removeFile = (index: number) => setFiles((prev) => prev.filter((_, i) => i !== index));

  const handleSubmit = async () => {
    if (!description.trim() && files.length === 0) {
      setError("Please add a description or attach at least one file.");
      return;
    }
    setBusy(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("escrowTransactionId", escrowTransactionId);
      formData.append("submitterRole", submitterRole);
      formData.append("description", description.trim());
      files.forEach((f) => formData.append("files", f));

      const res = await fetch("/api/disputes/evidence", { method: "POST", body: formData });
      const payload = await res.json();

      if (!res.ok) {
        setError(payload.error || "Failed to submit evidence.");
        return;
      }

      setSuccess(true);
      setDescription("");
      setFiles([]);
      onSubmitted?.();

      // Refresh existing evidence list
      fetch(`/api/disputes/evidence?escrowTransactionId=${escrowTransactionId}`)
        .then((r) => r.json())
        .then((data) => setExisting(data.evidence ?? []));

      setTimeout(() => setSuccess(false), 3000);
    } catch {
      setError("Failed to submit evidence. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const totalNewFiles = files.length;
  const existingFileCount = ownSubmissions.reduce((n, e) => n + e.filePaths.length, 0);
  const remainingSlots = Math.max(0, 5 - totalNewFiles);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full border-violet-300 text-violet-800 hover:bg-violet-50">
          {hasOwn ? "View / Update Evidence" : "Submit Evidence"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Arbitration Evidence</DialogTitle>
          <DialogDescription>
            Review your submitted evidence and add more if needed. The Survex team reviews all
            submissions before making a decision.
          </DialogDescription>
        </DialogHeader>

        {loadingExisting ? (
          <p className="text-sm text-slate-500 py-4 text-center">Loading evidence…</p>
        ) : (
          <div className="space-y-5">
            {/* ── Previously submitted evidence (own) ── */}
            {hasOwn && (
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Your previous submissions
                </p>
                {ownSubmissions.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2"
                  >
                    <p className="text-xs text-slate-400">
                      Submitted {new Date(ev.createdAt).toLocaleString("en-ZA")}
                    </p>
                    {ev.description ? (
                      <p className="text-sm text-slate-700 whitespace-pre-wrap">{ev.description}</p>
                    ) : null}
                    {ev.signedUrls.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {ev.signedUrls.map((url, idx) =>
                          isPdf(ev.filePaths[idx] ?? "") ? (
                            <a
                              key={idx}
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-violet-700 hover:bg-violet-50 transition"
                            >
                              PDF {idx + 1} →
                            </a>
                          ) : (
                            <a
                              key={idx}
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block h-16 w-16 overflow-hidden rounded-lg border border-slate-200 bg-white hover:opacity-80 transition"
                            >
                              <img
                                src={url}
                                alt={`Evidence ${idx + 1}`}
                                className="h-full w-full object-cover"
                              />
                            </a>
                          ),
                        )}
                      </div>
                    )}
                    {ev.filePaths.length === 0 && !ev.description && (
                      <p className="text-xs text-slate-400 italic">No files or description attached.</p>
                    )}
                  </div>
                ))}
                {existingFileCount > 0 && (
                  <p className="text-xs text-slate-500">
                    {existingFileCount} file{existingFileCount !== 1 ? "s" : ""} submitted across{" "}
                    {ownSubmissions.length} submission{ownSubmissions.length !== 1 ? "s" : ""}.
                  </p>
                )}
              </div>
            )}

            {/* ── New submission form ── */}
            <div className="space-y-3 rounded-xl border border-violet-200 bg-violet-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-violet-700">
                {hasOwn ? "Add more evidence" : "Submit evidence"}
              </p>

              {success ? (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800 text-center">
                  Evidence submitted. The Survex team has been notified.
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="ev-description">Description</Label>
                    <Textarea
                      id="ev-description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={
                        submitterRole === "buyer"
                          ? "Explain what went wrong — damage, wrong item, non-delivery, etc."
                          : "Explain your position — proof of fulfilment, why the dispute is unjustified, etc."
                      }
                      rows={4}
                      disabled={busy}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Supporting files (optional)</Label>
                    <p className="text-xs text-slate-500">
                      Images or PDFs — max 10 MB each, up to {remainingSlots} more file{remainingSlots !== 1 ? "s" : ""}.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={busy || remainingSlots === 0}
                    >
                      {remainingSlots === 0 ? "Max files reached" : "Attach file"}
                    </Button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={ACCEPTED_TYPES}
                      multiple
                      className="hidden"
                      onChange={handleFileChange}
                      disabled={busy}
                    />

                    {files.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {files.map((f, i) => (
                          <li
                            key={`${f.name}-${i}`}
                            className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs border border-violet-100"
                          >
                            <span className="truncate text-slate-700">{f.name}</span>
                            <button
                              type="button"
                              onClick={() => removeFile(i)}
                              className="shrink-0 text-slate-400 hover:text-rose-600"
                              disabled={busy}
                            >
                              ✕
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {error && <p className="text-sm text-rose-600">{error}</p>}

                  <div className="flex gap-2 pt-1">
                    <Button variant="outline" className="flex-1" onClick={() => setOpen(false)} disabled={busy}>
                      Close
                    </Button>
                    <Button className="flex-1" onClick={handleSubmit} disabled={busy}>
                      {busy ? "Submitting…" : "Submit"}
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
