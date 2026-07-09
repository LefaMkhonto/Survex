# Dashboard Home Upgrades + Payment/Arbitration Reliability Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix two escrow/arbitration reliability bugs found via root-cause investigation — a worker scheduling gap that can skip the 24h/48h timeout sweep entirely, and a UI/worker inconsistency that keeps showing the seller's 24-hour dispute countdown after a milestone has already been escalated to Survex arbitration — then add a storefront share button to the business dashboard home, surface service chats/quotes on the business home and product orders on the customer home, and send a "payment confirmed" email for quote/milestone payments (currently missing entirely).

**Architecture:** Tasks 1-2 are targeted bug fixes, each backed by a confirmed root cause: a one-line control-flow fix in the worker's main loop (Task 1), and a metadata-flag consistency fix shared between the worker's automatic 3-strike escalation and the existing manual escalation path, consumed by a UI fix that suppresses the now-stale countdown/buttons once that flag is set (Task 2). Tasks 3-7 are additive UI/notification work on top of existing, unchanged data models and existing API routes/server actions — no new tables, no new API routes. No escrow state machine or TradeSafe mutation logic changes anywhere in this plan beyond the two explicitly-diagnosed fixes in Tasks 1-2.

**Tech Stack:** Next.js 16 App Router (React Server Components + one client component), Drizzle ORM/Postgres, Tailwind v4, lucide-react icons, @react-email/render + Resend for email, a long-running Node worker (`tsx workers/tradesafe-worker.ts`).

## Global Constraints

- There is no test runner in this repo. "Done" = `npx tsc --noEmit` passes clean per task, and `npm run build` passes clean at the end (per `CLAUDE.md`).
- Do not modify the quote page, escrow decision logic, or TradeSafe integration beyond what's explicitly diagnosed and requested in this plan: the worker loop-scheduling fix (Task 1), the arbitration-escalation metadata/UI consistency fix (Task 2), and the additive payment-confirmed email (Tasks 6-7). No other escrow state transitions or TradeSafe mutation calls change.
- Money values are ZAR; format with `R` prefix and `.toFixed(2)`, matching existing conventions.
- Next.js 16 route `params` are Promises — not touched by this plan (no route params involved), but keep in mind if any adjacent code is touched.
- No new npm dependencies — no toast library, no test framework. Confirmed no `sonner`/`useToast` anywhere in the repo.

---

### Task 1: Worker must run the escrow-timeout sweep on every loop tick

**Root cause:** `workerLoop` in `workers/tradesafe-worker.ts` only calls `processEscrowTimeouts(deps)` — the function that checks the 24h auto-accept, 24h `AWAITING_SELLER_CANCEL` auto-cancel, the 3-strike arbitration freeze, and the 48h stale-arbitration admin alert — *after* processing a non-empty batch of reconciliation jobs. When `claimDueJobs()` returns zero jobs (the normal quiet-system case — confirmed by reading `src/domains/tradesafe/repositories/job-repo.ts:84-98`, which returns `[]` whenever no `tradesafe_reconciliation_jobs` row has `status = "pending"` and `run_at <= now`), the loop takes an early `continue` and skips the sweep entirely for that tick. Three of the four things the sweep does (3-strike freeze, 48h admin alert, `AWAITING_SELLER_CANCEL` auto-cancel) have no independently-scheduled job as a backup, so this is their only trigger.

**Files:**
- Modify: `workers/tradesafe-worker.ts`

**Interfaces:** none — internal control-flow fix only, no signature changes.

- [ ] **Step 1: Make the sweep run every tick regardless of job queue state**

In `workers/tradesafe-worker.ts`, replace the `workerLoop` function:

```ts
async function workerLoop(deps: WorkerDeps) {
  console.log("[Worker] Started");

  while (true) {
    try {
      const jobs = await deps.reconciliationJobRepository.claimDueJobs({
        workerId: WORKER_ID,
        batchSize: BATCH_SIZE,
      });

      if (jobs.length === 0) {
        await sleep(SLEEP_MS);
        continue;
      }

      console.log(`[Worker] Processing ${jobs.length} jobs`);

      for (const job of jobs) {
        await processJob(deps, job);
      }

      await processEscrowTimeouts(deps);
    } catch (error) {
      console.error("[Worker] Loop error:", error);
    }

    await sleep(SLEEP_MS);
  }
}
```

with:

```ts
async function workerLoop(deps: WorkerDeps) {
  console.log("[Worker] Started");

  while (true) {
    try {
      const jobs = await deps.reconciliationJobRepository.claimDueJobs({
        workerId: WORKER_ID,
        batchSize: BATCH_SIZE,
      });

      if (jobs.length > 0) {
        console.log(`[Worker] Processing ${jobs.length} jobs`);

        for (const job of jobs) {
          await processJob(deps, job);
        }
      }

      // Runs every tick regardless of whether any reconciliation job was
      // due — this is the only trigger for the 3-strike arbitration freeze,
      // the 48h stale-arbitration admin alert, and the AWAITING_SELLER_CANCEL
      // 24h auto-cancel, none of which have a separately-scheduled job as a
      // backup. Previously this was skipped whenever claimDueJobs() returned
      // zero jobs, which is the normal quiet-system state.
      await processEscrowTimeouts(deps);
    } catch (error) {
      console.error("[Worker] Loop error:", error);
    }

    await sleep(SLEEP_MS);
  }
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors in `workers/tradesafe-worker.ts`.

- [ ] **Step 3: Verify by reading the diff (and running the worker locally if credentials are configured)**

There is no test runner. First, re-read `git diff workers/tradesafe-worker.ts` and confirm `processEscrowTimeouts(deps)` is now called unconditionally on every loop iteration, still inside the same `try` block (so a thrown error there is caught and logged, not crash-looping the process), and that job processing (`processJob`) still only runs when `jobs.length > 0`.

If `DATABASE_URL` and TradeSafe credentials are configured locally, additionally run:

```bash
npx tsx workers/tradesafe-worker.ts
```

Expected: `[Worker] Started` logs, the process keeps ticking every `TRADESAFE_WORKER_SLEEP_MS` (default 5000ms) without crashing even when there are no due reconciliation jobs. Stop with Ctrl+C. If credentials aren't configured, skip the live run — the diff read is sufficient given this is a pure control-flow change with no altered logic inside `processEscrowTimeouts` itself.

- [ ] **Step 4: Commit**

```bash
git add workers/tradesafe-worker.ts
git commit -m "Run escrow-timeout sweep every worker tick, not just when jobs are queued"
```

---

### Task 2: Stop showing the seller dispute countdown once escalated to arbitration

**Root cause:** `components/common/allocation-progress.tsx` decides whether to show the "24-hour seller response window" countdown, the "Acknowledge Dispute / Resume Delivery" button, and the "Escalate to Survex Arbitration" button purely from `allocation.state === "DISPUTED"`. But `escalateToArbitration` (`src/lib/escrow-transactions.ts:1225-1234`) deliberately keeps the TradeSafe-mirrored allocation `state` at `"DISPUTED"` after escalation (no real TradeSafe mutation happens yet) and instead sets `metadata.arbitrationRequired = true` to signal the escalation — a flag the component never reads, even though `buildTimelineEntries` in the same file already reads it for the timeline. Confirmed the equivalent product-order components (`ProductOrderActions.tsx`, `SellerOrderActions.tsx`, `ProductOrderTimeline.tsx`) don't have this bug, because they correctly key off the real `escrow_transactions.status` instead.

Separately, the worker's automatic 3-strike freeze (`processEscrowRow` in `workers/tradesafe-worker.ts`) doesn't set that same `arbitrationRequired` metadata flag at all — only the manual "Escalate to Survex Arbitration" button path does. So both halves need fixing together: the worker must set the flag consistently, and the UI must read it.

**Files:**
- Modify: `workers/tradesafe-worker.ts` (set the same metadata flag on the automatic 3-strike freeze that the manual escalation path already sets)
- Modify: `components/common/allocation-progress.tsx` (suppress the countdown/buttons once the flag is set)

**Interfaces:**
- Produces/consumes: `allocation.metadata.arbitrationRequired: boolean` — set by both the pre-existing manual `escalateToArbitration` path (unchanged) and the worker's automatic path (new in Step 1 below), read by the UI fix (Step 3 below).

- [ ] **Step 1: Set the arbitration metadata flag in the worker's 3-dispute freeze path**

In `workers/tradesafe-worker.ts`, inside `processEscrowRow`, replace:

```ts
      if (localAllocation) {
        await updateTradeSafeAllocationState({
          milestoneId: localAllocation.milestone_id,
          allocationId: localAllocation.id,
          state: TRADE_SAFE_ALLOCATION_STATES.DISPUTED,
          lastSyncedAt: now.toISOString(),
        });
      }

      await deps.db.insert(deps.tradesafeEventLogs).values({
        event_id: `escrow:arbitration-required:${row.id}:${Date.now()}`,
```

with:

```ts
      if (localAllocation) {
        await updateTradeSafeAllocationState({
          milestoneId: localAllocation.milestone_id,
          allocationId: localAllocation.id,
          state: TRADE_SAFE_ALLOCATION_STATES.DISPUTED,
          lastSyncedAt: now.toISOString(),
        });

        // Mirror the metadata flag that the manual "Escalate to Survex
        // Arbitration" button sets (escalateToArbitration in
        // src/lib/escrow-transactions.ts), so the UI can detect escalation
        // even though the TradeSafe-mirrored allocation state stays DISPUTED
        // here — no real TradeSafe mutation happens on this automatic path.
        await deps.db
          .update(deps.serviceMilestoneAllocations)
          .set({
            metadata: {
              ...(localAllocation.metadata || {}),
              arbitrationRequired: true,
              arbitrationEscalatedAt: now.toISOString(),
              arbitrationEscalatedBy: "system",
            },
            updated_at: now.toISOString(),
          })
          .where(eq(deps.serviceMilestoneAllocations.id, localAllocation.id));
      }

      await deps.db.insert(deps.tradesafeEventLogs).values({
        event_id: `escrow:arbitration-required:${row.id}:${Date.now()}`,
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors in `workers/tradesafe-worker.ts`.

- [ ] **Step 3: Add an `isEscalatedToArbitration` helper and suppress the countdown**

In `components/common/allocation-progress.tsx`, add this function immediately after the existing `isDisputeState` function:

```ts
function isEscalatedToArbitration(allocation: AllocationCardModel) {
  const metadata = allocation.metadata || {};
  return metadata.arbitrationRequired === true;
}
```

Then, in `getCountdownWindow`, replace:

```ts
  if (isDisputeState(allocation.state)) {
    const metadata = allocation.metadata || {};
    const startedAt =
```

with:

```ts
  if (isDisputeState(allocation.state)) {
    if (isEscalatedToArbitration(allocation)) {
      // Already escalated to Survex arbitration — funds are frozen and the
      // TradeSafe 24h auto-cancel no longer applies (see escalateToArbitration
      // in src/lib/escrow-transactions.ts). Showing a "seller response
      // window" countdown here would be misleading.
      return null;
    }

    const metadata = allocation.metadata || {};
    const startedAt =
```

- [ ] **Step 4: Suppress the dispute-response and escalate buttons once escalated**

In the `AllocationCard` function, replace:

```ts
  const isInitiated = allocation.state === "INITIATED";
  const isReviewPending = allocation.state === "PENDING_CONFIRMATION";
  const isCreated = allocation.state === "CREATED";
  const isDisputed = isDisputeState(allocation.state);
  const deadlinePassed = Boolean(countdown?.expired);
  const showBuyerReviewActions = role === "CUSTOMER" && isReviewPending;
  const showBuyerStartTransaction =
    role === "CUSTOMER" && isCreated && canStartFromSequence;
  const showBuyerCancel =
    role === "CUSTOMER" &&
    isInitiated &&
    canCancelAllocation({ state: allocation.state, role: "CUSTOMER" });
  const showSellerDisputeResponse =
    role === "BUSINESS" && isDisputed && !deadlinePassed;
  // Either party can escalate an active dispute straight to Survex arbitration.
  const showEscalateArbitration = isDisputed && !deadlinePassed;
```

with:

```ts
  const isInitiated = allocation.state === "INITIATED";
  const isReviewPending = allocation.state === "PENDING_CONFIRMATION";
  const isCreated = allocation.state === "CREATED";
  const isDisputed = isDisputeState(allocation.state);
  const isEscalated = isEscalatedToArbitration(allocation);
  const deadlinePassed = Boolean(countdown?.expired);
  const showBuyerReviewActions = role === "CUSTOMER" && isReviewPending;
  const showBuyerStartTransaction =
    role === "CUSTOMER" && isCreated && canStartFromSequence;
  const showBuyerCancel =
    role === "CUSTOMER" &&
    isInitiated &&
    canCancelAllocation({ state: allocation.state, role: "CUSTOMER" });
  const showSellerDisputeResponse =
    role === "BUSINESS" && isDisputed && !deadlinePassed && !isEscalated;
  // Either party can escalate an active dispute straight to Survex arbitration
  // — but only once; ServiceArbitrationPanel takes over after that.
  const showEscalateArbitration = isDisputed && !deadlinePassed && !isEscalated;
```

- [ ] **Step 5: Fix the "Current Status" summary text for the same reason**

Still in `AllocationCard`, replace:

```ts
  const activeLifecycleValue =
    countdownWindow && countdown
      ? `${countdownWindow.actionLabel} ${deadlineLabel}`
      : allocation.state === "FUNDS_RELEASED"
        ? formatDate(allocation.released_at)
        : allocation.state === "CANCELED" || allocation.state === "REFUNDED"
          ? formatDate(allocation.cancelled_at)
          : allocation.state === "DISPUTED" || isDisputed
            ? "Waiting for seller response"
            : allocation.state === "PENDING_CONFIRMATION"
              ? "Waiting for buyer confirmation"
              : allocation.state;
```

with:

```ts
  const activeLifecycleValue =
    countdownWindow && countdown
      ? `${countdownWindow.actionLabel} ${deadlineLabel}`
      : allocation.state === "FUNDS_RELEASED"
        ? formatDate(allocation.released_at)
        : allocation.state === "CANCELED" || allocation.state === "REFUNDED"
          ? formatDate(allocation.cancelled_at)
          : isEscalated
            ? "Escalated to Survex arbitration"
            : allocation.state === "DISPUTED" || isDisputed
              ? "Waiting for seller response"
              : allocation.state === "PENDING_CONFIRMATION"
                ? "Waiting for buyer confirmation"
                : allocation.state;
```

- [ ] **Step 6: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors in `components/common/allocation-progress.tsx`.

- [ ] **Step 7: Verify**

There is no automated test harness. Verify by reasoning through the logic with `allocation.state = "DISPUTED"` and `allocation.metadata = { arbitrationRequired: true }`:
- `getDeadlineCountdown` now returns `null` (via the new early return in `getCountdownWindow`), so the amber countdown card in `AllocationCard`'s render (gated on `{countdownWindow && countdown && (...)}`) does not render.
- `showSellerDisputeResponse` and `showEscalateArbitration` are both `false`, so neither the "Acknowledge Dispute / Resume Delivery" nor the "Escalate to Survex Arbitration" button renders.
- `ServiceArbitrationPanel` still renders unconditionally on `isDisputed` (unchanged), showing its own independently-fetched "Escalated to Survex arbitration" banner.
- `activeLifecycleValue` now reads "Escalated to Survex arbitration" instead of "Waiting for seller response".

If you have (or can seed) a service quote with a milestone you can drive into a `DISPUTED` state and then click "Escalate to Survex Arbitration" as either party, start the dev server, open that quote's chat page, and confirm the countdown card and both buttons disappear immediately after escalating, while the arbitration panel appears.

- [ ] **Step 8: Commit**

```bash
git add workers/tradesafe-worker.ts components/common/allocation-progress.tsx
git commit -m "Stop showing the seller dispute countdown once a milestone is escalated to arbitration"
```

---

### Task 3: Share store button on business dashboard home

**Files:**
- Create: `components/dashboard/ShareStoreButton.tsx`
- Modify: `app/dashboard/page.tsx` (imports + business lookup + heading row)

**Interfaces:**
- Produces: `ShareStoreButton` React component, props `{ businessId: string; businessName: string }`. No other task depends on this.

- [ ] **Step 1: Create the `ShareStoreButton` client component**

Create `components/dashboard/ShareStoreButton.tsx`:

```tsx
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
```

- [ ] **Step 2: Wire the business lookup and button into the dashboard home**

In `app/dashboard/page.tsx`, add these imports at the top (alongside the existing ones):

```tsx
import { createClient } from "@/lib/supabase/server";
import { db } from "@/src/db";
import { businesses } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import ShareStoreButton from "@/components/dashboard/ShareStoreButton";
```

Immediately after the existing line `const productOrdersResult = await getSellerProductOrders();` (currently line 38), add:

```tsx
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const business = user
    ? await db.query.businesses.findFirst({
        where: eq(businesses.profiles_id, user.id),
      })
    : null;
```

Then replace the existing heading line:

```tsx
      <h1 className="text-2xl font-bold tracking-tight mb-6">Dashboard</h1>
```

with:

```tsx
      <div className="flex items-center justify-between mb-6 gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        {business ? (
          <ShareStoreButton
            businessId={business.id}
            businessName={business.name ?? "Your store"}
          />
        ) : null}
      </div>
```

Note: `app/dashboard/layout.tsx` already redirects to `/login` or `/onboarding` before this page renders if there's no authenticated user or business, so `business` will be non-null in practice — the `null` check is just a type-safety guard, not expected dead UI.

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors related to `app/dashboard/page.tsx` or `components/dashboard/ShareStoreButton.tsx`.

- [ ] **Step 4: Manually verify in the browser**

Start the dev server, log in as a business owner, open `/dashboard`. Confirm:
- The "Share your store" button renders next to the "Dashboard" heading.
- Clicking it either opens the native share sheet (if supported) or copies a URL of the form `http://localhost:3000/browse/<businessId>` to the clipboard and the button label flips to "Copied!" for ~2 seconds.
- Pasting the copied URL into a new tab loads that business's public storefront (`/browse/[businessId]` route).

- [ ] **Step 5: Commit**

```bash
git add components/dashboard/ShareStoreButton.tsx app/dashboard/page.tsx
git commit -m "Add share-store button to business dashboard home"
```

---

### Task 4: Business dashboard home — Active Quotes and Recent Chats sections

**Files:**
- Modify: `app/dashboard/page.tsx`

**Interfaces:**
- Consumes: existing `GET /api/dashboard/chats` (returns `{ rows: Array<ServiceConversation & { listingTitle: string; customerName: string }> }`) and existing `GET /api/dashboard/quotes` (returns `{ rows: Array<Quote & { milestonesCount: number; listingTitle: string; customerName: string }> }`). Neither endpoint needs any change.

- [ ] **Step 1: Add row types and a quotes fetch**

In `app/dashboard/page.tsx`, add these types near the top of the file (after the existing `STATUS_COLOR` const):

```tsx
type ConversationRow = {
  id: string;
  listingTitle: string;
  customerName: string;
  latest_message_at: string | null;
};

type QuoteRow = {
  id: string;
  conversation_id: string;
  listingTitle: string;
  customerName: string;
  status: string;
  total: string | number;
};
```

Replace the existing "Conversation count" block:

```tsx
  // Conversation count
  let chatCount = 0;
  try {
    const chatsResp = await fetch(`${baseUrl}/api/dashboard/chats`, {
      headers: { Cookie: cookieHeader },
      cache: "no-store",
    });
    if (chatsResp.ok) {
      const { rows } = await chatsResp.json();
      chatCount = (rows as unknown[])?.length ?? 0;
    }
  } catch {
    // non-fatal
  }
```

with:

```tsx
  // Chats + quotes
  let chatRows: ConversationRow[] = [];
  try {
    const chatsResp = await fetch(`${baseUrl}/api/dashboard/chats`, {
      headers: { Cookie: cookieHeader },
      cache: "no-store",
    });
    if (chatsResp.ok) {
      const { rows } = await chatsResp.json();
      chatRows = (rows ?? []) as ConversationRow[];
    }
  } catch {
    // non-fatal
  }

  let quoteRows: QuoteRow[] = [];
  try {
    const quotesResp = await fetch(`${baseUrl}/api/dashboard/quotes`, {
      headers: { Cookie: cookieHeader },
      cache: "no-store",
    });
    if (quotesResp.ok) {
      const { rows } = await quotesResp.json();
      quoteRows = (rows ?? []) as QuoteRow[];
    }
  } catch {
    // non-fatal
  }

  const chatCount = chatRows.length;
  const recentChats = chatRows.slice(0, 4);
  const activeQuotes = quoteRows.filter(
    (q) => q.status !== "rejected" && q.status !== "completed",
  );
```

- [ ] **Step 2: Add the `MessageSquare` icon import**

Add to the top imports:

```tsx
import { MessageSquare } from "lucide-react";
```

- [ ] **Step 3: Restructure the left column to include the new sections**

Replace this block:

```tsx
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
        {/* ── Active Orders ── */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Active Orders</h2>
            <Link
              href="/dashboard/orders"
              className="text-xs text-primary hover:underline"
            >
              See all →
            </Link>
          </div>

          {productOrdersResult.error ? (
            <p className="text-sm text-red-600">{productOrdersResult.error}</p>
          ) : null}

          {activeOrders.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-500">
              No active orders yet.
            </div>
          ) : (
            activeOrders.map((order) => (
              <div
                key={order.id}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link
                      href={`/dashboard/orders/${order.id}`}
                      className="font-medium text-slate-900 hover:underline text-sm"
                    >
                      Order {order.id.slice(0, 8)}
                    </Link>
                    <p className="text-xs text-slate-500 mt-0.5">
                      R{order.total_amount.toFixed(2)} ·{" "}
                      {new Date(order.created_at).toLocaleDateString("en-ZA")}
                    </p>
                    {order.status === "in_transit" && order.tracking_number ? (
                      <p className="text-xs text-amber-700 mt-1">
                        Tracking: {order.tracking_number}
                        {order.courier_name ? ` · ${order.courier_name}` : ""}
                      </p>
                    ) : null}
                  </div>
                  <span
                    className={`text-xs font-medium px-2 py-1 rounded-full shrink-0 ${STATUS_COLOR[order.status] ?? "bg-slate-100 text-slate-600"}`}
                  >
                    {STATUS_LABELS[order.status] ?? order.status}
                  </span>
                </div>

                {order.status === "funds_received" ? (
                  <SendForDeliveryModal orderId={order.id} />
                ) : null}
                {order.status === "in_transit" ? (
                  <ConfirmDeliveryButton orderId={order.id} />
                ) : null}
              </div>
            ))
          )}
        </div>

        {/* ── Milestone Calendar ── */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Milestones</h2>
            <Link
              href="/dashboard/milestones"
              className="text-xs text-primary hover:underline"
            >
              Manage →
            </Link>
          </div>
          <MilestoneCalendarWidget events={milestoneEvents} />
        </div>
      </div>
```

with:

```tsx
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
        <div className="space-y-6">
          {/* ── Active Orders ── */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Active Orders</h2>
              <Link
                href="/dashboard/orders"
                className="text-xs text-primary hover:underline"
              >
                See all →
              </Link>
            </div>

            {productOrdersResult.error ? (
              <p className="text-sm text-red-600">{productOrdersResult.error}</p>
            ) : null}

            {activeOrders.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-500">
                No active orders yet.
              </div>
            ) : (
              activeOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Link
                        href={`/dashboard/orders/${order.id}`}
                        className="font-medium text-slate-900 hover:underline text-sm"
                      >
                        Order {order.id.slice(0, 8)}
                      </Link>
                      <p className="text-xs text-slate-500 mt-0.5">
                        R{order.total_amount.toFixed(2)} ·{" "}
                        {new Date(order.created_at).toLocaleDateString("en-ZA")}
                      </p>
                      {order.status === "in_transit" && order.tracking_number ? (
                        <p className="text-xs text-amber-700 mt-1">
                          Tracking: {order.tracking_number}
                          {order.courier_name ? ` · ${order.courier_name}` : ""}
                        </p>
                      ) : null}
                    </div>
                    <span
                      className={`text-xs font-medium px-2 py-1 rounded-full shrink-0 ${STATUS_COLOR[order.status] ?? "bg-slate-100 text-slate-600"}`}
                    >
                      {STATUS_LABELS[order.status] ?? order.status}
                    </span>
                  </div>

                  {order.status === "funds_received" ? (
                    <SendForDeliveryModal orderId={order.id} />
                  ) : null}
                  {order.status === "in_transit" ? (
                    <ConfirmDeliveryButton orderId={order.id} />
                  ) : null}
                </div>
              ))
            )}
          </div>

          {/* ── Active Quotes ── */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Active Quotes</h2>
              <Link
                href="/dashboard/quotes"
                className="text-xs text-primary hover:underline"
              >
                See all →
              </Link>
            </div>

            {activeQuotes.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-500">
                No active quotes yet.
              </div>
            ) : (
              <div className="space-y-2">
                {activeQuotes.map((quote) => (
                  <Link
                    key={quote.id}
                    href={`/dashboard/chats/${quote.conversation_id}`}
                    className="flex items-center justify-between bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-sm transition-all"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate text-sm">
                        {quote.listingTitle}
                      </p>
                      <p className="text-xs text-slate-500">{quote.customerName}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 ml-4">
                      <span className="text-xs font-medium px-2 py-1 rounded-full bg-slate-100 text-slate-600">
                        {quote.status}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        R{Number(quote.total).toFixed(2)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* ── Recent Chats ── */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Recent Chats</h2>
              <Link
                href="/dashboard/chats"
                className="text-xs text-primary hover:underline"
              >
                See all →
              </Link>
            </div>

            {recentChats.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-500">
                No conversations yet.
              </div>
            ) : (
              <div className="space-y-2">
                {recentChats.map((conv) => (
                  <Link
                    key={conv.id}
                    href={`/dashboard/chats/${conv.id}`}
                    className="flex items-center gap-3 bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-sm transition-all"
                  >
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <MessageSquare className="w-4 h-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-900 truncate text-sm">
                        {conv.customerName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{conv.listingTitle}</p>
                    </div>
                    <p className="text-xs text-slate-400 shrink-0">
                      {conv.latest_message_at
                        ? new Date(conv.latest_message_at).toLocaleDateString("en-ZA")
                        : "—"}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Milestone Calendar ── */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Milestones</h2>
            <Link
              href="/dashboard/milestones"
              className="text-xs text-primary hover:underline"
            >
              Manage →
            </Link>
          </div>
          <MilestoneCalendarWidget events={milestoneEvents} />
        </div>
      </div>
```

The "Active conversations" stat card at the top of the page keeps using `chatCount` unchanged — no edit needed there since `chatCount` is still computed (now derived from `chatRows.length` instead of an inline fetch result).

- [ ] **Step 4: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors in `app/dashboard/page.tsx`.

- [ ] **Step 5: Manually verify in the browser**

On `/dashboard` as a business owner with at least one service conversation and one quote:
- Confirm an "Active Quotes" section appears below Active Orders, listing quotes with status/total, linking to `/dashboard/chats/[conversationId]`.
- Confirm a "Recent Chats" section appears below that, listing up to 4 conversations by customer name/listing title, linking to `/dashboard/chats/[id]`.
- Confirm the "Active conversations" stat card at the top still shows the correct count and its link still works.

- [ ] **Step 6: Commit**

```bash
git add app/dashboard/page.tsx
git commit -m "Show active quotes and recent chats on business dashboard home"
```

---

### Task 5: Customer dashboard home — Active Orders section

**Files:**
- Modify: `app/api/customer-dashboard/route.ts`
- Modify: `app/customer-dashboard/page.tsx`

**Interfaces:**
- Consumes: existing `GET /api/customer-dashboard` response shape (extended in this task with a `total_amount` field on each `productOrders` entry — this endpoint is also consumed by `app/customer-dashboard/chats/page.tsx`, which destructures `{ conversations, productOrders }` and does not read `total_amount`, so adding the field is backward-compatible).

- [ ] **Step 1: Add `total_amount` to the product orders API response**

In `app/api/customer-dashboard/route.ts`, replace:

```ts
    const enrichedOrders = productOrders.map((o) => ({
      id: o.id,
      status: o.status,
      businessId: o.business_id,
      businessName: o.business_id ? (orderBizMap.get(o.business_id) ?? "Unknown business") : "Unknown business",
      createdAt: o.createdAt,
      updatedAt: o.updated_at,
    }));
```

with:

```ts
    const enrichedOrders = productOrders.map((o) => ({
      id: o.id,
      status: o.status,
      businessId: o.business_id,
      businessName: o.business_id ? (orderBizMap.get(o.business_id) ?? "Unknown business") : "Unknown business",
      total_amount: o.total_amount,
      createdAt: o.createdAt,
      updatedAt: o.updated_at,
    }));
```

(`orders.total_amount` is a Drizzle `numeric` column, so `o.total_amount` is `string | null` here — matches how `app/customer-dashboard/orders/page.tsx` already consumes it with `Number(order.total_amount ?? 0)`.)

- [ ] **Step 2: Add the `ProductOrderRow` type and reuse the status maps in the home page**

In `app/customer-dashboard/page.tsx`, add this type next to the existing `CalendarEvent` type:

```tsx
type ProductOrderRow = {
  id: string;
  status: string;
  businessName: string;
  total_amount: string | number | null;
  createdAt: string;
};
```

Add these two consts next to the existing `STATUS_BADGE` const:

```tsx
const ORDER_STATUS_LABELS: Record<string, string> = {
  payment_pending: "Payment Pending",
  funds_received: "Funds Secured",
  in_transit: "In Transit",
  pending_confirmation: "Awaiting Confirmation",
  funds_released: "Funds Released",
  cancelled: "Cancelled",
  disputed: "Disputed",
};

const ORDER_STATUS_COLOR: Record<string, string> = {
  payment_pending: "bg-slate-100 text-slate-700",
  funds_received: "bg-blue-50 text-blue-700",
  in_transit: "bg-amber-50 text-amber-700",
  pending_confirmation: "bg-violet-50 text-violet-700",
  funds_released: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-red-50 text-red-700",
  disputed: "bg-rose-50 text-rose-700",
};
```

(Named `ORDER_STATUS_*` rather than `STATUS_*` because this file already has a `STATUS_BADGE` const for quote statuses — the two enums use overlapping words like "completed" with different meanings, so keeping them visually distinct avoids confusion.)

- [ ] **Step 3: Consume `productOrders` from the API response and derive active orders**

Replace:

```tsx
  const { conversations, quoteRows, cartItems, cartListings } =
    (await dashResp.json()) as {
      conversations: ConversationRow[];
      quoteRows: QuoteRow[];
      cartItems: CartItemRow[];
      cartListings: CartListingRow[];
    };
```

with:

```tsx
  const { conversations, quoteRows, cartItems, cartListings, productOrders } =
    (await dashResp.json()) as {
      conversations: ConversationRow[];
      quoteRows: QuoteRow[];
      cartItems: CartItemRow[];
      cartListings: CartListingRow[];
      productOrders: ProductOrderRow[];
    };
```

Add this next to the existing `activeQuotes` derivation:

```tsx
  const activeOrders = productOrders.filter(
    (o) => o.status !== "funds_released" && o.status !== "cancelled",
  );
```

- [ ] **Step 4: Add the Active Orders section**

Insert this new `<section>` immediately before the existing `{/* ── Active Quotes / Service Orders ── */}` section (i.e. as the first item inside the `<div className="space-y-6">` main column):

```tsx
          {/* ── Active Orders ── */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Active Orders</h2>
              <Link href="/customer-dashboard/orders" className="text-xs text-primary hover:underline">
                See all →
              </Link>
            </div>

            {activeOrders.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col gap-2">
                <p className="text-sm text-slate-500">No active orders yet.</p>
                <Link href="/browse" className="text-sm text-primary hover:underline">
                  Browse products →
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {activeOrders.map((order) => (
                  <Link
                    key={order.id}
                    href={`/customer-dashboard/orders/${order.id}`}
                    className="flex items-center justify-between bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-sm transition-all"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate text-sm">
                        Order {order.id.slice(0, 8)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {order.businessName} ·{" "}
                        {new Date(order.createdAt).toLocaleDateString("en-ZA")}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 ml-4">
                      <span
                        className={`text-xs font-medium px-2 py-1 rounded-full ${ORDER_STATUS_COLOR[order.status] ?? "bg-slate-100 text-slate-600"}`}
                      >
                        {ORDER_STATUS_LABELS[order.status] ?? order.status}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        R{Number(order.total_amount ?? 0).toFixed(2)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

```

- [ ] **Step 5: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors in `app/api/customer-dashboard/route.ts` or `app/customer-dashboard/page.tsx`.

- [ ] **Step 6: Manually verify in the browser**

Log in as a customer with at least one non-completed product order and visit `/customer-dashboard`. Confirm:
- An "Active Orders" section appears above "Active Quotes", showing order id, business name, date, status badge, and ZAR amount.
- Clicking an order row navigates to `/customer-dashboard/orders/[id]`.
- If the customer has no active orders, the empty state ("No active orders yet." + "Browse products →") renders instead.

- [ ] **Step 7: Commit**

```bash
git add app/api/customer-dashboard/route.ts app/customer-dashboard/page.tsx
git commit -m "Show active product orders on customer dashboard home"
```

---

### Task 6: Milestone payment-received email template and sender

**Files:**
- Create: `lib/email/templates/milestone-payment-received.tsx`
- Modify: `lib/email/send-email.ts`

**Interfaces:**
- Produces: `sendMilestonePaymentReceivedEmails(allocationId: string): Promise<void>`, exported from `lib/email/send-email.ts`. Task 7 calls this function by exact name.

- [ ] **Step 1: Create the email template**

Create `lib/email/templates/milestone-payment-received.tsx`:

```tsx
import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import {
  buttonRow,
  buttonStyle,
  colors,
  paragraph,
  title,
} from "@/lib/email/theme";

interface MilestonePaymentReceivedEmailProps {
  role: "buyer" | "seller";
  conversationId: string;
  milestoneTitle: string;
  milestoneAmount: string;
  businessName: string;
}

export default function MilestonePaymentReceivedEmail({
  role,
  conversationId,
  milestoneTitle,
  milestoneAmount,
  businessName,
}: MilestonePaymentReceivedEmailProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const chatUrl =
    role === "seller"
      ? `${baseUrl}/dashboard/chats/${conversationId}`
      : `${baseUrl}/customer-dashboard/chats/${conversationId}`;

  const titleText =
    role === "seller" ? "Payment received — you can start work" : "Payment confirmed";

  const bodyText =
    role === "seller"
      ? `Payment for milestone "${milestoneTitle}" (R ${milestoneAmount}) has been confirmed and is now secured in escrow. You can start delivering the work.`
      : `Your payment of R ${milestoneAmount} for milestone "${milestoneTitle}" has been confirmed and is now secured in escrow with ${businessName}. They will start work shortly.`;

  return (
    <EmailLayout preview={`${titleText} — ${milestoneTitle}`} accent="success">
      <Text style={title}>{titleText}</Text>
      <Text style={paragraph}>{bodyText}</Text>
      <Section style={badge}>
        <Text style={badgeLabel}>Payment secured in escrow</Text>
        <Text style={badgeTitle}>{milestoneTitle}</Text>
        <Text style={badgeAmount}>R {milestoneAmount}</Text>
      </Section>
      <Section style={buttonRow}>
        <Button style={buttonStyle("success")} href={chatUrl}>
          Open conversation
        </Button>
      </Section>
    </EmailLayout>
  );
}

const badge = {
  backgroundColor: "#f0fdf4",
  border: "1px solid #bbf7d0",
  borderRadius: "10px",
  padding: "16px 20px",
  margin: "24px 0",
};

const badgeLabel = {
  fontSize: "11px",
  fontWeight: "700",
  color: colors.success,
  textTransform: "uppercase" as const,
  letterSpacing: "0.08em",
  margin: "0 0 4px",
};

const badgeTitle = {
  fontSize: "17px",
  fontWeight: "600",
  color: colors.foreground,
  margin: "0 0 4px",
};

const badgeAmount = {
  fontSize: "15px",
  color: colors.success,
  fontWeight: "600",
  margin: "0",
};
```

- [ ] **Step 2: Import the template in `send-email.ts`**

In `lib/email/send-email.ts`, add this import right after the existing `import MilestoneFundsReleasedEmail from "./templates/milestone-funds-released";` line:

```ts
import MilestonePaymentReceivedEmail from "./templates/milestone-payment-received";
```

- [ ] **Step 3: Add the send function**

In `lib/email/send-email.ts`, insert this function immediately before the existing `export async function sendMilestoneFundsReleasedEmails(allocationId: string) {` function:

```ts
/** Both parties notified once TradeSafe confirms a milestone payment landed in escrow. */
export async function sendMilestonePaymentReceivedEmails(allocationId: string) {
  try {
    const ctx = await getMilestoneCtx(allocationId);
    if (!ctx) return;

    const props = {
      milestoneTitle: ctx.milestone.title,
      milestoneAmount: ctx.milestone.amount,
      conversationId: ctx.conversationId,
      businessName: ctx.businessName,
    };

    await Promise.all([
      ctx.buyerEmail
        ? renderAndSend(
            ctx.buyerEmail,
            `Payment confirmed — "${ctx.milestone.title}"`,
            MilestonePaymentReceivedEmail({ ...props, role: "buyer" }),
          )
        : null,
      ctx.sellerEmail
        ? renderAndSend(
            ctx.sellerEmail,
            `Payment received — "${ctx.milestone.title}"`,
            MilestonePaymentReceivedEmail({ ...props, role: "seller" }),
          )
        : null,
    ]);
  } catch (err) {
    console.error("[email] sendMilestonePaymentReceivedEmails failed:", {
      allocationId,
      err,
    });
  }
}

```

- [ ] **Step 4: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors in `lib/email/templates/milestone-payment-received.tsx` or `lib/email/send-email.ts`.

- [ ] **Step 5: Render the template standalone to verify it compiles and looks right**

There is no test runner in this repo, so verify the template by rendering it to HTML with a throwaway script:

Create `scripts/tmp-render-milestone-payment-email.ts`:

```ts
import { render } from "@react-email/render";
import MilestonePaymentReceivedEmail from "../lib/email/templates/milestone-payment-received";
import { writeFileSync } from "fs";

async function main() {
  const buyerHtml = await render(
    MilestonePaymentReceivedEmail({
      role: "buyer",
      conversationId: "test-conversation-id",
      milestoneTitle: "Logo design — round 1",
      milestoneAmount: "1500.00",
      businessName: "Acme Design Co",
    }),
  );
  writeFileSync("milestone-payment-received-buyer.html", buyerHtml);

  const sellerHtml = await render(
    MilestonePaymentReceivedEmail({
      role: "seller",
      conversationId: "test-conversation-id",
      milestoneTitle: "Logo design — round 1",
      milestoneAmount: "1500.00",
      businessName: "Acme Design Co",
    }),
  );
  writeFileSync("milestone-payment-received-seller.html", sellerHtml);

  console.log("Rendered both variants successfully.");
}

main();
```

Run: `npx tsx scripts/tmp-render-milestone-payment-email.ts`
Expected output: `Rendered both variants successfully.`

Open `milestone-payment-received-buyer.html` and `milestone-payment-received-seller.html` in a browser and confirm the copy, amount, and "Open conversation" button link render correctly for each role.

Then delete the throwaway script and rendered files — they're verification scaffolding, not part of the codebase:

```bash
rm scripts/tmp-render-milestone-payment-email.ts milestone-payment-received-buyer.html milestone-payment-received-seller.html
```

- [ ] **Step 6: Commit**

```bash
git add lib/email/templates/milestone-payment-received.tsx lib/email/send-email.ts
git commit -m "Add milestone payment-received email template and sender"
```

---

### Task 7: Send the payment-received email once TradeSafe confirms milestone funds

**Files:**
- Modify: `actions/handle-payment-success.ts`

**Interfaces:**
- Consumes: `sendMilestonePaymentReceivedEmails(allocationId: string)` from Task 6, and the existing `FUNDED_TRADE_SAFE_STATES: Set<TradeSafeAllocationState>` already defined at the top of this file (lines 60-67).

- [ ] **Step 1: Import the new send function**

In `actions/handle-payment-success.ts`, replace:

```ts
import { sendProductOrderEmails } from "@/lib/email/send-email";
```

with:

```ts
import {
  sendProductOrderEmails,
  sendMilestonePaymentReceivedEmails,
} from "@/lib/email/send-email";
```

- [ ] **Step 2: Compute whether this call newly confirmed funding**

In the quote/milestone branch of `handlePaymentSuccessByTransactionId`, find this existing block:

```ts
    const remoteAllocation = txResult.transaction?.allocations?.[0];
    const remoteAllocationId = remoteAllocation?.id || "";
    const remoteState =
      mapTradeSafeStateToMilestoneState(remoteAllocation?.state) ||
      TRADE_SAFE_ALLOCATION_STATES.PAYMENT_PENDING;

    if (!remoteAllocationId) {
      return { error: "TradeSafe allocation id missing after payment success" };
    }
```

and add this immediately after it:

```ts

    // Only email once, on the transition into a funded state — guards
    // against duplicate emails if this handler is invoked again for the
    // same transaction (e.g. the buyer refreshes the redirect page).
    const wasAlreadyFunded = FUNDED_TRADE_SAFE_STATES.has(
      localAllocation.state as TradeSafeAllocationState,
    );
    const isNewlyFunded =
      FUNDED_TRADE_SAFE_STATES.has(remoteState) && !wasAlreadyFunded;
```

- [ ] **Step 3: Send the email once the escrow row is confirmed to exist**

Find this existing block (the escrow-creation-if-missing step, right after the `db.transaction`):

```ts
    // After the DB transaction, ensure an escrow row exists (create if missing).
    const existingEscrowAfter = await db.query.escrow_transactions.findFirst({
      where: eq(escrow_transactions.milestone_id, localAllocation.milestone_id),
    });

    if (!existingEscrowAfter) {
      await createEscrowTransaction({
        transactionKind: "service_milestone",
        buyerId: conversation.customer_profile_id,
        sellerId: business.profiles_id,
        businessId: business.id,
        orderId: null,
        quoteId: quote.id,
        milestoneId: localAllocation.milestone_id,
        tradesafeTransactionId: transactionId,
        tradesafeAllocationId: remoteAllocationId,
        status: ESCROW_STATUSES.INITIATED,
      });
    }
```

and add this immediately after it (before the `// Enqueue a retry job...` comment):

```ts

    if (isNewlyFunded) {
      sendMilestonePaymentReceivedEmails(localAllocation.id).catch(() => null);
    }
```

- [ ] **Step 4: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors in `actions/handle-payment-success.ts`.

- [ ] **Step 5: Manually verify the guard logic by reading the diff**

There is no way to safely simulate a real TradeSafe webhook in this environment. Re-read the modified function end-to-end (`git diff actions/handle-payment-success.ts`) and confirm:
- `isNewlyFunded` is only `true` when `remoteState` is in `FUNDED_TRADE_SAFE_STATES` AND the allocation's state before this call was not already funded.
- The email call happens after the escrow row is guaranteed to exist, and is wrapped in `.catch(() => null)` so an email failure can never surface as a payment error to the caller (matching the existing `sendProductOrderEmails` call's behavior on line ~188 of the same file).
- No existing state-transition, escrow-creation, or TradeSafe mutation call was altered — only the email side-effect was added.

- [ ] **Step 6: Commit**

```bash
git add actions/handle-payment-success.ts
git commit -m "Send payment-confirmed email once TradeSafe funds a quote milestone"
```

---

### Task 8: Final verification

**Files:** none (verification only)

- [ ] **Step 1: Full typecheck**

Run: `npx tsc --noEmit`
Expected: no errors anywhere in the repo.

- [ ] **Step 2: Full production build**

Run: `npm run build`
Expected: build completes with no errors.

- [ ] **Step 3: Lint**

Run: `npm run lint`
Expected: no new lint errors introduced by this work (pre-existing warnings elsewhere in the repo are out of scope).

- [ ] **Step 4: End-to-end manual smoke test**

With the dev server running:
- As a business owner: visit `/dashboard`, confirm the share button, Active Quotes, and Recent Chats sections all render and their links work.
- As a customer: visit `/customer-dashboard`, confirm the new Active Orders section renders and its links work.
- If you can drive a service milestone into a disputed + escalated state locally, confirm the countdown/buttons disappear as described in Task 2, Step 7.
- Confirm `npm run build` output includes both `/dashboard` and `/customer-dashboard` as valid routes with no new warnings tied to this work.

No commit for this task — it's verification of the seven commits already made in Tasks 1-7.
