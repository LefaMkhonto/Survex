// app/guides/_components/guide.tsx
//
// Shared building blocks for Survex how-to guides. Styled against STYLE_GUIDE.md:
// semantic Tailwind v4 tokens (no hard-coded colours), lucide-react icons, and the
// status-badge palette. No "use client" — these are Server Components, plain markup.
//
// <Shot> is the docs↔capture bridge: its props declare which screen + state to grab.
// Before capture it renders a labelled placeholder; after the Playwright run drops PNGs
// into /public/guide-shots, flip SHOTS_CAPTURED to true and every guide swaps placeholders
// for real images. The capture script reads guide-shots.manifest.json (generated from these
// same props) so docs and shot list never drift.

import type { ReactNode } from "react";
import { Camera } from "lucide-react";
import MarketingNav from "@/components/common/MarketingNav";

type Viewport = "desktop" | "mobile";
type Persona = "seller" | "buyer" | "public";

// One switch: flip to true once screenshots have been generated.
const SHOTS_CAPTURED = true;

export function Guide({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <MarketingNav />
      <article className="max-w-3xl mx-auto px-4 py-12">
        <header className="mb-10 border-b border-border pb-8">
          <p className="text-sm font-semibold text-primary uppercase tracking-widest mb-2">
            {eyebrow}
          </p>
          <h1 className="text-4xl font-bold text-slate-900 tracking-tight leading-tight">
            {title}
          </h1>
          <div className="mt-4 text-base leading-relaxed text-slate-600">
            {intro}
          </div>
        </header>
        <ol className="space-y-12">{children}</ol>
      </article>
    </>
  );
}

export function Step({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[2.25rem_1fr] gap-4">
      <span
        aria-hidden
        className="flex items-center justify-center w-9 h-9 rounded-full bg-primary text-primary-foreground text-sm font-semibold"
      >
        {n}
      </span>
      <div className="space-y-3 pt-1">
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        <div className="space-y-3 text-base leading-relaxed text-slate-700">
          {children}
        </div>
      </div>
    </li>
  );
}

export function Note({
  kind = "info",
  children,
}: {
  kind?: "info" | "warn";
  children: ReactNode;
}) {
  // Uses sanctioned status-badge pairings from the style guide.
  const styles =
    kind === "warn"
      ? "border-amber-200 bg-amber-50 text-amber-800"
      : "border-border bg-muted text-muted-foreground";
  return (
    <div
      className={`rounded-lg border px-4 py-3 text-sm leading-relaxed ${styles}`}
    >
      {children}
    </div>
  );
}

// Maps a transaction/escrow state to the style guide's status colours.
// Useful inside guide copy, e.g. <StatusBadge state="DISPUTED" />.
const STATE_STYLES: Record<string, string> = {
  pending: "bg-slate-100 text-slate-700",
  payment_pending: "bg-slate-100 text-slate-700",
  CREATED: "bg-slate-100 text-slate-700",
  INITIATED: "bg-blue-50 text-blue-700",
  in_transit: "bg-blue-50 text-blue-700",
  in_progress: "bg-amber-50 text-amber-700",
  PENDING_CONFIRMATION: "bg-violet-50 text-violet-700",
  delivered: "bg-violet-50 text-violet-700",
  COMPLETED: "bg-emerald-50 text-emerald-700",
  FUNDS_RELEASED: "bg-emerald-50 text-emerald-700",
  completed: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-red-50 text-red-700",
  CANCELLED: "bg-red-50 text-red-700",
  DISPUTED: "bg-rose-50 text-rose-700",
  FUNDS_FROZEN_FOR_DISPUTE: "bg-rose-50 text-rose-700",
};

export function StatusBadge({
  state,
  label,
}: {
  state: string;
  label?: string;
}) {
  const cls = STATE_STYLES[state] ?? "bg-slate-100 text-slate-700";
  return (
    <span className={`text-xs font-medium px-2 py-1 rounded-full ${cls}`}>
      {label ?? state}
    </span>
  );
}

export function Shot({
  id,
  route,
  state,
  as: persona = "buyer",
  viewport = "desktop",
  caption,
}: {
  id: string;
  route: string;
  state: string;
  as?: Persona;
  viewport?: Viewport;
  caption: string;
}) {
  const src = `/guide-shots/${id}-${viewport}.png`;

  return (
    <figure
      className="my-2 overflow-hidden rounded-xl border border-slate-200 bg-card"
      data-shot-id={id}
      data-shot-route={route}
      data-shot-state={state}
      data-shot-as={persona}
      data-shot-viewport={viewport}
    >
      {SHOTS_CAPTURED ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={caption} className="block w-full" />
      ) : (
        <div className="flex flex-col gap-1 bg-muted px-4 py-6 font-mono text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5 font-semibold text-slate-700">
            <Camera className="w-4 h-4" /> {id}
          </span>
          <span>route: {route}</span>
          <span>state: {state}</span>
          <span>
            as: {persona} · {viewport}
          </span>
        </div>
      )}
      <figcaption className="border-t border-slate-200 bg-card px-4 py-2 text-sm text-slate-600">
        {caption}
      </figcaption>
    </figure>
  );
}
