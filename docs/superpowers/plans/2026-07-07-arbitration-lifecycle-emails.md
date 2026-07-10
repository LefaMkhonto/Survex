# Arbitration Lifecycle Emails Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every arbitration-lifecycle transition (entering Stage 1 local Survex arbitration, entering Stage 2 external TradeSafe arbitration) sends an email to both parties, for both product orders and service milestones, with a working dashboard link — closing 4 currently-silent trigger paths and fixing a broken-link bug in 2 already-shipped emails.

**Architecture:** Two new React Email templates (`arbitration-opened.tsx`, `arbitration-escalated.tsx`) built on the existing shared `EmailLayout`/`theme.ts`. One new shared sender module (`src/lib/arbitration-notifications.ts`) with a kind-aware dashboard-link resolver (order URL for products, chat URL for milestones via `quotes.conversation_id`) reused by both the new senders and two already-shipped arbitration emails. New sender calls are added at the exact points in existing code where the relevant state transition already happens — no changes to dispute/arbitration business logic itself.

**Tech Stack:** React Email (`@react-email/components`, `@react-email/render`), Resend, Drizzle ORM, TypeScript, `tsx` for verification scripts.

## Global Constraints

- Brand hex tokens (reuse verbatim, do not recompute): `colors.destructive` = `#e7000b`, `colors.foreground` = `#0a0a0a`, `colors.warning` = `#fc9a00`.
- Every new/changed email uses `eyebrowLabel="Survex Arbitration"` and renders through the shared `EmailLayout` from `lib/email/components/EmailLayout.tsx` (do not hand-roll HTML or reintroduce per-file style objects for the shell).
- `FROM` for every arbitration email in this plan is `"Survex Arbitration <admin@survex.co.za>"` (matches the two already-shipped arbitration emails — note this is a hardcoded string in those two routes, distinct from the plain `FROM` export in `lib/email/resend.ts` which is `"Survex <admin@survex.co.za>"`; the new shared sender module uses the plain `lib/email/resend.ts` `FROM`/`getResend()` pair, matching every other `src/lib/*-notifications.ts` module in this codebase).
- No SLA/timeframe language in the Stage-1 "opened" email — nothing in the codebase backs a promised admin-response time.
- No per-cause differentiation in the Stage-1 "opened" email — identical message regardless of what triggered the transition (3-dispute threshold vs. manual escalation).
- The Stage-2 "escalated" email's `party_rejected` copy stays neutral — it must not name which party rejected, since both parties receive the identical email.
- No test runner exists in this repo. Verification is a throwaway `tsx` script per task (never `git add`-ed), plus `npx tsc --noEmit` and `npm run build` in the final task. Run scripts with `node_modules/.bin/tsx <path>` (not `npx tsx`, which can stall in this environment on first invocation).
- Do not modify dispute/arbitration business logic (state transitions, TradeSafe mutations, consent bookkeeping, dispute counting) beyond adding the new email calls at existing transition points, and the two specifically-named bug-fix edits in Task 6.

---

## File Structure Overview

| File | Responsibility |
|---|---|
| `lib/email/templates/arbitration-opened.tsx` (new) | Stage-1 "entered local arbitration" email |
| `lib/email/templates/arbitration-escalated.tsx` (new) | Stage-2 "escalated to TradeSafe" email, reason-aware |
| `src/lib/arbitration-notifications.ts` (new) | Shared senders + kind-aware dashboard-link resolver |
| `src/lib/escrow-transactions.ts` | Export `getParticipantEmails`; call `notifyArbitrationOpened` at 3 existing Stage-1 transition points |
| `workers/tradesafe-worker.ts` | Call `notifyArbitrationOpened` at the 3-strike auto-freeze transition |
| `app/api/admin/disputes/[transactionId]/route.ts` | Call `notifyArbitrationEscalated` on manual escalation; fix dashboard-link bug on consent-request |
| `app/api/disputes/[transactionId]/consent/route.ts` | Call `notifyArbitrationEscalated` on rejection; fix dashboard-link bug on resolution |
| `src/lib/order-notifications.tsx` | Remove now-redundant `notifyArbitrationStarted` |
| `actions/product-orders.ts` | Remove its one call site |

---

### Task 1: New arbitration email templates

**Files:**
- Create: `lib/email/templates/arbitration-opened.tsx`
- Create: `lib/email/templates/arbitration-escalated.tsx`

**Interfaces:**
- Produces: `ArbitrationOpenedEmail(props: { role: "buyer" | "seller"; dashboardHref: string })` (default export).
- Produces: `ArbitrationEscalatedEmail(props: { reason: "admin_escalated" | "party_rejected"; role: "buyer" | "seller"; dashboardHref: string })` (default export).
- Consumes: `EmailLayout` (`lib/email/components/EmailLayout.tsx`), `buttonRow`/`buttonStyle`/`colors`/`paragraph`/`title` (`lib/email/theme.ts`) — all already exist from the prior email-styling-consolidation plan.

- [ ] **Step 1: Create `lib/email/templates/arbitration-opened.tsx`**

```tsx
import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, colors, paragraph, title } from "@/lib/email/theme";

interface ArbitrationOpenedEmailProps {
  role: "buyer" | "seller";
  dashboardHref: string;
}

export default function ArbitrationOpenedEmail({
  role,
  dashboardHref,
}: ArbitrationOpenedEmailProps) {
  return (
    <EmailLayout
      preview="Your transaction has entered Survex arbitration"
      eyebrowLabel="Survex Arbitration"
      accent="destructive"
    >
      <Text style={title}>Your transaction has entered arbitration</Text>
      <Text style={paragraph}>
        This transaction has been escalated to Survex&apos;s internal
        arbitration process. Funds remain frozen while our team reviews the
        case.
      </Text>
      <Section style={noticeBox}>
        <Text style={noticeLabel}>What happens next</Text>
        <Text style={noticeText}>
          A member of the Survex team will review the case and reach out with
          a proposed resolution or next step.
        </Text>
      </Section>
      <Text style={paragraph}>
        As the <strong>{role}</strong> on this transaction, you can track its
        status from your dashboard.
      </Text>
      <Section style={buttonRow}>
        <Button style={buttonStyle("destructive")} href={dashboardHref}>
          View transaction
        </Button>
      </Section>
    </EmailLayout>
  );
}

const noticeBox = {
  margin: "16px 0",
  padding: "16px",
  backgroundColor: "#fef2f2",
  border: "1px solid #fecaca",
  borderRadius: "10px",
};

const noticeLabel = {
  margin: "0",
  fontSize: "16px",
  fontWeight: "700",
  color: colors.destructive,
};

const noticeText = {
  margin: "8px 0 0",
  fontSize: "14px",
  color: colors.foreground,
};
```

- [ ] **Step 2: Create `lib/email/templates/arbitration-escalated.tsx`**

```tsx
import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, paragraph, title } from "@/lib/email/theme";

interface ArbitrationEscalatedEmailProps {
  reason: "admin_escalated" | "party_rejected";
  role: "buyer" | "seller";
  dashboardHref: string;
}

export default function ArbitrationEscalatedEmail({
  reason,
  role,
  dashboardHref,
}: ArbitrationEscalatedEmailProps) {
  const bodyText =
    reason === "admin_escalated"
      ? "An administrator has escalated this case to TradeSafe for external arbitration. TradeSafe's team will now review the case directly and provide a final decision."
      : "The proposed resolution was not accepted by both parties, so this case has been escalated to TradeSafe for external arbitration. TradeSafe's team will now review the case directly.";

  return (
    <EmailLayout
      preview="Your case has been escalated to TradeSafe"
      eyebrowLabel="Survex Arbitration"
      accent="destructive"
    >
      <Text style={title}>Escalated to TradeSafe</Text>
      <Text style={paragraph}>{bodyText}</Text>
      <Text style={paragraph}>
        As the <strong>{role}</strong> on this transaction, you can track its
        status from your dashboard.
      </Text>
      <Section style={buttonRow}>
        <Button style={buttonStyle("destructive")} href={dashboardHref}>
          View transaction
        </Button>
      </Section>
    </EmailLayout>
  );
}
```

- [ ] **Step 3: Write and run a verification script**

Create `scripts/_verify-arbitration-email.tsx` (temporary — never `git add` this file):

```tsx
import { render } from "@react-email/render";
import ArbitrationOpenedEmail from "@/lib/email/templates/arbitration-opened";
import ArbitrationEscalatedEmail from "@/lib/email/templates/arbitration-escalated";

async function main() {
  const opened = await render(
    ArbitrationOpenedEmail({ role: "buyer", dashboardHref: "https://survex.co.za/customer-dashboard/orders/o1" }),
  );
  const escalatedAdmin = await render(
    ArbitrationEscalatedEmail({ reason: "admin_escalated", role: "seller", dashboardHref: "https://survex.co.za/dashboard/orders/o1" }),
  );
  const escalatedRejected = await render(
    ArbitrationEscalatedEmail({ reason: "party_rejected", role: "buyer", dashboardHref: "https://survex.co.za/customer-dashboard/orders/o1" }),
  );

  const checks: [string, boolean][] = [
    ["opened uses destructive accent", opened.includes("#e7000b")],
    ["opened has Survex Arbitration eyebrow", opened.includes("Survex Arbitration")],
    ["escalated(admin) mentions administrator", escalatedAdmin.includes("An administrator has escalated")],
    ["escalated(rejected) mentions proposed resolution", escalatedRejected.includes("The proposed resolution was not accepted")],
    ["escalated(rejected) does not name a party", !escalatedRejected.includes("buyer rejected") && !escalatedRejected.includes("seller rejected")],
  ];
  for (const [label, ok] of checks) {
    console.log(ok ? "PASS" : "FAIL", "-", label);
    if (!ok) process.exitCode = 1;
  }
}
main();
```

Run: `node_modules/.bin/tsx scripts/_verify-arbitration-email.tsx`
Expected output: five `PASS` lines, exit code 0.

- [ ] **Step 4: Delete the verification script**

```bash
rm scripts/_verify-arbitration-email.tsx
```

- [ ] **Step 5: Commit**

```bash
git add lib/email/templates/arbitration-opened.tsx lib/email/templates/arbitration-escalated.tsx
git commit -m "Add arbitration-opened and arbitration-escalated email templates"
```

---

### Task 2: Shared arbitration-notifications sender module

**Files:**
- Create: `src/lib/arbitration-notifications.ts`
- Modify: `src/lib/escrow-transactions.ts:147` (export `getParticipantEmails`)

**Interfaces:**
- Consumes: `ArbitrationOpenedEmail`, `ArbitrationEscalatedEmail` (Task 1); `getResend`/`FROM` from `lib/email/resend.ts`; `db` from `@/src/db`; `escrow_transactions`/`quotes` from `@/src/db/schema`.
- Produces: `notifyArbitrationOpened(transactionId: string): Promise<void>` and `notifyArbitrationEscalated(transactionId: string, reason: "admin_escalated" | "party_rejected"): Promise<void>` — both exported from `src/lib/arbitration-notifications.ts`, consumed by Tasks 3–6. Also produces `resolveDashboardLinks(transaction: typeof escrow_transactions.$inferSelect): Promise<{ buyerHref: string; sellerHref: string } | null>` (exported), consumed by Task 6.
- `escrow-transactions.ts`'s `getParticipantEmails` keeps its exact existing signature (`(transaction: EscrowTransactionRow) => Promise<{ buyerEmail: string | null; sellerEmail: string | null }>`) — only its visibility changes (`function` → `export function`). **Note:** this creates a two-way import between `escrow-transactions.ts` and `arbitration-notifications.ts` (Task 3 adds the reverse import). This is safe because both `getParticipantEmails` and `notifyArbitrationOpened`/`notifyArbitrationEscalated` are hoisted `async function` declarations that are only ever called at runtime, never executed at module-evaluation time — Step 4 below verifies this explicitly at runtime, not just via typecheck.

- [ ] **Step 1: Export `getParticipantEmails` from `src/lib/escrow-transactions.ts`**

At line 147, change:

```ts
async function getParticipantEmails(transaction: EscrowTransactionRow) {
```

to:

```ts
export async function getParticipantEmails(transaction: EscrowTransactionRow) {
```

(No other change to this function — its body at lines 148–161 stays exactly as-is.)

- [ ] **Step 2: Create `src/lib/arbitration-notifications.ts`**

```ts
/**
 * Shared email notifications for arbitration-lifecycle transitions
 * (entering Stage 1 local Survex arbitration, entering Stage 2 external
 * TradeSafe arbitration). Works for both product orders and service
 * milestones, since both are rows in `escrow_transactions`.
 */

import { render } from "@react-email/render";
import { db } from "@/src/db";
import { escrow_transactions, quotes } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import { getParticipantEmails } from "@/src/lib/escrow-transactions";
import { getResend, FROM } from "@/lib/email/resend";
import ArbitrationOpenedEmail from "@/lib/email/templates/arbitration-opened";
import ArbitrationEscalatedEmail from "@/lib/email/templates/arbitration-escalated";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

type EscrowTransactionRow = typeof escrow_transactions.$inferSelect;

/**
 * Resolves each party's dashboard link for a transaction. Product orders
 * link to the order page; service milestones have no order_id, so this
 * resolves through quote_id -> quotes.conversation_id to link to the chat
 * instead. Returns null if the necessary id is missing (nothing to link to).
 */
export async function resolveDashboardLinks(
  transaction: EscrowTransactionRow,
): Promise<{ buyerHref: string; sellerHref: string } | null> {
  if (transaction.transaction_kind === "product") {
    if (!transaction.order_id) return null;
    return {
      buyerHref: `${BASE_URL}/customer-dashboard/orders/${transaction.order_id}`,
      sellerHref: `${BASE_URL}/dashboard/orders/${transaction.order_id}`,
    };
  }

  if (!transaction.quote_id) return null;
  const quote = await db.query.quotes.findFirst({
    where: eq(quotes.id, transaction.quote_id),
    columns: { conversation_id: true },
  });
  if (!quote) return null;

  return {
    buyerHref: `${BASE_URL}/customer-dashboard/chats/${quote.conversation_id}`,
    sellerHref: `${BASE_URL}/dashboard/chats/${quote.conversation_id}`,
  };
}

/** Sent when a transaction first enters Stage 1 (FUNDS_FROZEN_FOR_DISPUTE). */
export async function notifyArbitrationOpened(transactionId: string) {
  try {
    const transaction = await db.query.escrow_transactions.findFirst({
      where: eq(escrow_transactions.id, transactionId),
    });
    if (!transaction) return;

    const [links, { buyerEmail, sellerEmail }] = await Promise.all([
      resolveDashboardLinks(transaction),
      getParticipantEmails(transaction),
    ]);
    if (!links) return;

    const resend = getResend();
    if (!resend) return;

    await Promise.allSettled([
      buyerEmail
        ? resend.emails.send({
            from: FROM,
            to: buyerEmail,
            subject: "Your transaction has entered arbitration",
            html: await render(
              ArbitrationOpenedEmail({ role: "buyer", dashboardHref: links.buyerHref }),
            ),
          })
        : null,
      sellerEmail
        ? resend.emails.send({
            from: FROM,
            to: sellerEmail,
            subject: "Your transaction has entered arbitration",
            html: await render(
              ArbitrationOpenedEmail({ role: "seller", dashboardHref: links.sellerHref }),
            ),
          })
        : null,
    ]);
  } catch (err) {
    console.error("[arbitration-notifications] notifyArbitrationOpened:", err);
  }
}

/** Sent when a transaction reaches Stage 2 (ARBITRATION_ESCALATED). */
export async function notifyArbitrationEscalated(
  transactionId: string,
  reason: "admin_escalated" | "party_rejected",
) {
  try {
    const transaction = await db.query.escrow_transactions.findFirst({
      where: eq(escrow_transactions.id, transactionId),
    });
    if (!transaction) return;

    const [links, { buyerEmail, sellerEmail }] = await Promise.all([
      resolveDashboardLinks(transaction),
      getParticipantEmails(transaction),
    ]);
    if (!links) return;

    const resend = getResend();
    if (!resend) return;

    await Promise.allSettled([
      buyerEmail
        ? resend.emails.send({
            from: FROM,
            to: buyerEmail,
            subject: "Your case has been escalated to TradeSafe",
            html: await render(
              ArbitrationEscalatedEmail({ reason, role: "buyer", dashboardHref: links.buyerHref }),
            ),
          })
        : null,
      sellerEmail
        ? resend.emails.send({
            from: FROM,
            to: sellerEmail,
            subject: "Your case has been escalated to TradeSafe",
            html: await render(
              ArbitrationEscalatedEmail({ reason, role: "seller", dashboardHref: links.sellerHref }),
            ),
          })
        : null,
    ]);
  } catch (err) {
    console.error("[arbitration-notifications] notifyArbitrationEscalated:", err);
  }
}
```

- [ ] **Step 3: Confirm no other callers of `getParticipantEmails` broke**

```bash
grep -rn "getParticipantEmails" src/lib/escrow-transactions.ts src/lib/arbitration-notifications.ts
```
Expected: matches only inside `escrow-transactions.ts` (its definition plus its existing internal call sites, unchanged) and inside `arbitration-notifications.ts` (the new import and one call each in `notifyArbitrationOpened`/`notifyArbitrationEscalated`). No other files should reference it yet (Tasks 3–6 add the remaining wiring).

- [ ] **Step 4: Write and run a runtime verification script (confirms the circular import resolves correctly)**

Create `scripts/_verify-arbitration-notifications.ts` (temporary):

```ts
import { getParticipantEmails } from "@/src/lib/escrow-transactions";
import { notifyArbitrationOpened, notifyArbitrationEscalated, resolveDashboardLinks } from "@/src/lib/arbitration-notifications";

async function main() {
  const checks: [string, boolean][] = [
    ["getParticipantEmails is a function", typeof getParticipantEmails === "function"],
    ["notifyArbitrationOpened is a function", typeof notifyArbitrationOpened === "function"],
    ["notifyArbitrationEscalated is a function", typeof notifyArbitrationEscalated === "function"],
    ["resolveDashboardLinks is a function", typeof resolveDashboardLinks === "function"],
  ];
  for (const [label, ok] of checks) {
    console.log(ok ? "PASS" : "FAIL", "-", label);
    if (!ok) process.exitCode = 1;
  }

  // Call with a nonexistent id — both functions must resolve to a no-op
  // (return undefined) rather than throw, confirming the module graph
  // loaded correctly end-to-end (including the getParticipantEmails
  // cross-import) before any real transaction data is involved.
  await notifyArbitrationOpened("00000000-0000-0000-0000-000000000000");
  await notifyArbitrationEscalated("00000000-0000-0000-0000-000000000000", "admin_escalated");
  console.log("PASS - both functions ran against a nonexistent id without throwing");
}
main().catch((err) => {
  console.log("FAIL - threw:", err);
  process.exitCode = 1;
});
```

Run: `node_modules/.bin/tsx scripts/_verify-arbitration-notifications.ts`
Expected output: five `PASS` lines, exit code 0. (This will attempt a real database lookup for a nonexistent id, which resolves to `undefined`/no rows found and returns early — it does not require `RESEND_API_KEY` to be set, since `getResend()` returning `null` also short-circuits before any network call. It does require `DATABASE_URL` to be reachable, same as running the app locally.)

- [ ] **Step 5: Delete the verification script**

```bash
rm scripts/_verify-arbitration-notifications.ts
```

- [ ] **Step 6: Commit**

```bash
git add src/lib/arbitration-notifications.ts src/lib/escrow-transactions.ts
git commit -m "Add shared arbitration-notifications sender module"
```

---

### Task 3: Wire Stage-1 email into escrow-transactions.ts, retire notifyArbitrationStarted

**Files:**
- Modify: `src/lib/escrow-transactions.ts:423-525` (`disputeDelivery`), `:1123-1175` (`sellerEscalateToArbitration`), `:1185-1244` (`escalateToArbitration`)
- Modify: `src/lib/order-notifications.tsx:267-302` (remove `notifyArbitrationStarted`)
- Modify: `actions/product-orders.ts:1-30` (remove import), `:235-263` (remove call site)

**Interfaces:**
- Consumes: `notifyArbitrationOpened` from `src/lib/arbitration-notifications.ts` (Task 2).

- [ ] **Step 1: Add the import to `src/lib/escrow-transactions.ts`**

Near the top of the file, alongside the existing `@/src/lib/escrow-notifications` import, add:

```ts
import { notifyArbitrationOpened } from "@/src/lib/arbitration-notifications";
```

- [ ] **Step 2: Call it in `disputeDelivery`'s 3rd-dispute branch**

In `disputeDelivery` (starting at line 423), find this existing block (currently ends at line 525):

```ts
  const { sellerEmail } = await getParticipantEmails(transaction);
  if (sellerEmail) {
    await sendDisputeEmail({
      to: sellerEmail,
      transactionId: transaction.id,
    });
  }

  return updated;
}
```

Replace it with:

```ts
  const { sellerEmail } = await getParticipantEmails(transaction);
  if (sellerEmail) {
    await sendDisputeEmail({
      to: sellerEmail,
      transactionId: transaction.id,
    });
  }

  if (nextStatus === ESCROW_STATUSES.FUNDS_FROZEN_FOR_DISPUTE) {
    await notifyArbitrationOpened(transaction.id);
  }

  return updated;
}
```

(`nextStatus` is already in scope from earlier in this same function, line 453-456.)

- [ ] **Step 3: Call it in `sellerEscalateToArbitration`**

Find the end of this function (currently lines 1167-1175):

```ts
  if (transaction.order_id) {
    await db
      .update(orders)
      .set({ status: "disputed", updated_at: new Date().toISOString() })
      .where(eq(orders.id, transaction.order_id));
  }

  return updated;
}
```

Replace with:

```ts
  if (transaction.order_id) {
    await db
      .update(orders)
      .set({ status: "disputed", updated_at: new Date().toISOString() })
      .where(eq(orders.id, transaction.order_id));
  }

  await notifyArbitrationOpened(transaction.id);

  return updated;
}
```

- [ ] **Step 4: Call it in `escalateToArbitration`**

Find the end of this function (currently lines 1236-1244):

```ts
  if (transaction.transaction_kind === "product" && transaction.order_id) {
    await db
      .update(orders)
      .set({ status: "disputed", updated_at: new Date().toISOString() })
      .where(eq(orders.id, transaction.order_id));
  }

  return updated;
}
```

This is the last function in the file (no code follows it). Replace with:

```ts
  if (transaction.transaction_kind === "product" && transaction.order_id) {
    await db
      .update(orders)
      .set({ status: "disputed", updated_at: new Date().toISOString() })
      .where(eq(orders.id, transaction.order_id));
  }

  await notifyArbitrationOpened(transaction.id);

  return updated;
}
```

- [ ] **Step 5: Remove `notifyArbitrationStarted` from `src/lib/order-notifications.tsx`**

Delete this entire block (currently lines 267-302):

```tsx
/** Called when either party escalates to arbitration — both are notified */
export async function notifyArbitrationStarted(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties) return;

    const paragraphs: React.ReactNode[] = [
      "A dispute on this order has been escalated to the Survex arbitration team. The escrow funds are now frozen until a decision is made.",
      "Both parties may submit evidence through the order page. The Survex team will review all evidence and contact you with a resolution.",
      ref(parties.orderId),
    ];

    await Promise.all([
      parties.buyerEmail
        ? send(parties.buyerEmail, "Dispute escalated to arbitration — funds frozen", {
            title: "Your dispute has been escalated to arbitration",
            paragraphs,
            ctaLabel: "Submit evidence",
            ctaHref: orderLink("buyer", parties.orderId),
            accent: "destructive",
          })
        : null,
      parties.sellerEmail
        ? send(parties.sellerEmail, "Dispute escalated to arbitration — funds frozen", {
            title: "Dispute escalated to arbitration",
            paragraphs,
            ctaLabel: "Submit evidence",
            ctaHref: orderLink("seller", parties.orderId),
            accent: "destructive",
          })
        : null,
    ]);
  } catch (err) {
    console.error("[order-notifications] notifyArbitrationStarted:", err);
  }
}

```

(Leave everything before and after this block — including the blank line separating it from `notifyOrderCancelled` — otherwise unchanged.)

- [ ] **Step 6: Remove the import and call site in `actions/product-orders.ts`**

Find the import block containing:

```ts
  notifyArbitrationStarted,
```

Remove that line from the import (it is one line among several imported from `@/src/lib/order-notifications` — remove only this line, keep every other imported name).

Then in `sellerEscalateOrderToArbitration` (lines 235-263), find:

```ts
    revalidatePath("/dashboard");
    revalidatePath(`/customer-dashboard/orders/${orderId}`);

    notifyArbitrationStarted(orderId).catch(() => null);

    return { success: "Escalated to arbitration. Funds are now frozen." };
```

Replace with:

```ts
    revalidatePath("/dashboard");
    revalidatePath(`/customer-dashboard/orders/${orderId}`);

    return { success: "Escalated to arbitration. Funds are now frozen." };
```

(The email now fires from inside `sellerEscalateToArbitration` itself, per Step 3 above — no email call needed here anymore.)

- [ ] **Step 7: Confirm no other references to the removed function remain**

```bash
grep -rn "notifyArbitrationStarted" actions/ src/ app/ components/ lib/ workers/
```
Expected: no output (empty).

- [ ] **Step 8: Typecheck**

```bash
npx tsc --noEmit
```
Expected: no output, exit code 0.

- [ ] **Step 9: Commit**

```bash
git add src/lib/escrow-transactions.ts src/lib/order-notifications.tsx actions/product-orders.ts
git commit -m "Send arbitration-opened email on all Stage-1 transitions, retire narrower notifyArbitrationStarted"
```

---

### Task 4: Wire Stage-1 email into the worker's 3-strike auto-freeze path

**Files:**
- Modify: `workers/tradesafe-worker.ts:1-30` (add require), `:679-737` (3-strike branch)

**Interfaces:**
- Consumes: `notifyArbitrationOpened` from `src/lib/arbitration-notifications.ts` (Task 2). This worker file loads all its dependencies via top-level `require()` calls placed after `dotenv.config()` runs (see lines 1-25) — follow that exact same pattern, not `import`/`await import()`.

- [ ] **Step 1: Add the require, alongside the existing ones near the top of the file**

After the existing block:

```ts
const escrowTransactionsModule = require("@/src/lib/escrow-transactions");
```

add:

```ts
const arbitrationNotificationsModule = require("@/src/lib/arbitration-notifications");
const notifyArbitrationOpened = arbitrationNotificationsModule.notifyArbitrationOpened;
```

- [ ] **Step 2: Call it in the 3-strike auto-freeze branch**

Find this block (currently lines 722-737):

```ts
      await deps.db.insert(deps.tradesafeEventLogs).values({
        event_id: `escrow:arbitration-required:${row.id}:${Date.now()}`,
        event_type: "escrow.arbitration.required",
        source: "worker",
        payload: {
          transactionId: row.id,
          tradeSafeTransactionId: row.tradesafe_transaction_id,
          allocationId: row.tradesafe_allocation_id,
          disputeCount: row.dispute_count,
        },
        processing_status: "pending",
        error: "",
      });

      console.log(`[Worker] Escrow ${row.id} escalated to arbitration freeze`);
      return;
    }
```

Replace with:

```ts
      await deps.db.insert(deps.tradesafeEventLogs).values({
        event_id: `escrow:arbitration-required:${row.id}:${Date.now()}`,
        event_type: "escrow.arbitration.required",
        source: "worker",
        payload: {
          transactionId: row.id,
          tradeSafeTransactionId: row.tradesafe_transaction_id,
          allocationId: row.tradesafe_allocation_id,
          disputeCount: row.dispute_count,
        },
        processing_status: "pending",
        error: "",
      });

      await notifyArbitrationOpened(row.id);

      console.log(`[Worker] Escrow ${row.id} escalated to arbitration freeze`);
      return;
    }
```

- [ ] **Step 3: Typecheck**

```bash
npx tsc --noEmit
```
Expected: no output, exit code 0. (This worker file is plain CommonJS-style `require()` usage inside a `.ts` file already, matching its pre-existing pattern — `tsc` does not execute it, only typechecks the surrounding TypeScript, so this step just confirms nothing else in the file was broken by the edit.)

- [ ] **Step 4: Confirm the require line matches the file's existing convention**

```bash
grep -n "arbitrationNotificationsModule\|escrowTransactionsModule = require" workers/tradesafe-worker.ts
```
Expected: both the new `arbitrationNotificationsModule` lines and the existing `escrowTransactionsModule` line appear, in the same `const xModule = require(...)` style.

- [ ] **Step 5: Commit**

```bash
git add workers/tradesafe-worker.ts
git commit -m "Send arbitration-opened email from the worker's 3-strike auto-freeze path"
```

---

### Task 5: Wire Stage-2 email into the two escalation-to-TradeSafe code paths

**Files:**
- Modify: `app/api/admin/disputes/[transactionId]/route.ts:240-269` (`escalate_tradesafe` action)
- Modify: `app/api/disputes/[transactionId]/consent/route.ts:152-199` (`eitherRejected` branch)

**Interfaces:**
- Consumes: `notifyArbitrationEscalated` from `src/lib/arbitration-notifications.ts` (Task 2).

- [ ] **Step 1: Add the import to `app/api/admin/disputes/[transactionId]/route.ts`**

Alongside the existing imports near the top of the file, add:

```ts
import { notifyArbitrationEscalated } from "@/src/lib/arbitration-notifications";
```

- [ ] **Step 2: Call it in the `escalate_tradesafe` action**

Find this block (currently lines 240-269):

```ts
    // ── Escalate to TradeSafe (immediate, no consent needed) ──
    if (action === "escalate_tradesafe") {
      const comment = body.notes || "Escalated to TradeSafe by platform admin for external arbitration.";
      await allocationDisputeDelivery({
        allocationId: transaction.tradesafe_allocation_id,
        comment,
      });

      await db
        .update(escrow_transactions)
        .set({
          status: ESCROW_STATUSES.ARBITRATION_ESCALATED,
          arbitration_at: transaction.arbitration_at ?? now,
          updated_at: now,
        })
        .where(eq(escrow_transactions.id, transactionId));

      await db.insert(arbitration_decisions).values({
        escrow_transaction_id: transactionId,
        admin_email: adminEmail,
        decision_type: "escalate_tradesafe",
        decision_notes: body.notes || "",
        executed_at: now,
        created_at: now,
      });

      return NextResponse.json({
        success: "Dispute escalated to TradeSafe. allocationDisputeDelivery executed.",
      });
    }
```

Replace with:

```ts
    // ── Escalate to TradeSafe (immediate, no consent needed) ──
    if (action === "escalate_tradesafe") {
      const comment = body.notes || "Escalated to TradeSafe by platform admin for external arbitration.";
      await allocationDisputeDelivery({
        allocationId: transaction.tradesafe_allocation_id,
        comment,
      });

      await db
        .update(escrow_transactions)
        .set({
          status: ESCROW_STATUSES.ARBITRATION_ESCALATED,
          arbitration_at: transaction.arbitration_at ?? now,
          updated_at: now,
        })
        .where(eq(escrow_transactions.id, transactionId));

      await db.insert(arbitration_decisions).values({
        escrow_transaction_id: transactionId,
        admin_email: adminEmail,
        decision_type: "escalate_tradesafe",
        decision_notes: body.notes || "",
        executed_at: now,
        created_at: now,
      });

      await notifyArbitrationEscalated(transactionId, "admin_escalated");

      return NextResponse.json({
        success: "Dispute escalated to TradeSafe. allocationDisputeDelivery executed.",
      });
    }
```

- [ ] **Step 3: Add the import to `app/api/disputes/[transactionId]/consent/route.ts`**

Alongside the existing imports near the top of the file, add:

```ts
import { notifyArbitrationEscalated } from "@/src/lib/arbitration-notifications";
```

- [ ] **Step 4: Call it in the `eitherRejected` branch**

Find this block (currently lines 152-199):

```ts
    // ── If either party rejects → run TradeSafe mutations and escalate ──
    if (eitherRejected) {
      try {
        await allocationDisputeDelivery({
          allocationId: transaction.tradesafe_allocation_id,
          comment: "Auto-escalated to TradeSafe: a party rejected the admin-proposed resolution.",
        });
      } catch (mutationErr) {
        console.error("[consent] TradeSafe escalation mutations failed:", mutationErr);
        // Continue — record the decision even if TradeSafe API call failed
      }

      // Update escrow and order status — handed to TradeSafe (Stage 2 arbitration)
      await db
        .update(escrow_transactions)
        .set({
          status: ESCROW_STATUSES.ARBITRATION_ESCALATED,
          arbitration_at: transaction.arbitration_at ?? now,
          updated_at: now,
        })
        .where(eq(escrow_transactions.id, transactionId));

      if (transaction.order_id) {
        await db
          .update(orders)
          .set({ status: "disputed", updated_at: now })
          .where(eq(orders.id, transaction.order_id));
      }

      await db
        .update(arbitration_consent_requests)
        .set({ executed_at: now })
        .where(eq(arbitration_consent_requests.id, pending.id));

      await db.insert(arbitration_decisions).values({
        escrow_transaction_id: transactionId,
        admin_email: pending.admin_email,
        decision_type: "escalate_tradesafe",
        decision_notes: "Auto-escalated: a party rejected the proposed resolution. TradeSafe mutations executed.",
        executed_at: now,
        created_at: now,
      });

      return NextResponse.json({
        success: "You have rejected the proposed resolution. The dispute has been escalated to TradeSafe.",
        outcome: "rejected",
      });
    }
```

Replace with:

```ts
    // ── If either party rejects → run TradeSafe mutations and escalate ──
    if (eitherRejected) {
      try {
        await allocationDisputeDelivery({
          allocationId: transaction.tradesafe_allocation_id,
          comment: "Auto-escalated to TradeSafe: a party rejected the admin-proposed resolution.",
        });
      } catch (mutationErr) {
        console.error("[consent] TradeSafe escalation mutations failed:", mutationErr);
        // Continue — record the decision even if TradeSafe API call failed
      }

      // Update escrow and order status — handed to TradeSafe (Stage 2 arbitration)
      await db
        .update(escrow_transactions)
        .set({
          status: ESCROW_STATUSES.ARBITRATION_ESCALATED,
          arbitration_at: transaction.arbitration_at ?? now,
          updated_at: now,
        })
        .where(eq(escrow_transactions.id, transactionId));

      if (transaction.order_id) {
        await db
          .update(orders)
          .set({ status: "disputed", updated_at: now })
          .where(eq(orders.id, transaction.order_id));
      }

      await db
        .update(arbitration_consent_requests)
        .set({ executed_at: now })
        .where(eq(arbitration_consent_requests.id, pending.id));

      await db.insert(arbitration_decisions).values({
        escrow_transaction_id: transactionId,
        admin_email: pending.admin_email,
        decision_type: "escalate_tradesafe",
        decision_notes: "Auto-escalated: a party rejected the proposed resolution. TradeSafe mutations executed.",
        executed_at: now,
        created_at: now,
      });

      await notifyArbitrationEscalated(transactionId, "party_rejected");

      return NextResponse.json({
        success: "You have rejected the proposed resolution. The dispute has been escalated to TradeSafe.",
        outcome: "rejected",
      });
    }
```

- [ ] **Step 5: Write and run a verification script**

Create `scripts/_verify-arbitration-escalated-wiring.ts` (temporary):

```ts
import { notifyArbitrationEscalated } from "@/src/lib/arbitration-notifications";

async function main() {
  // Confirms the function accepts both reason values without throwing —
  // the two call sites use different literals, this catches a typo in either.
  await notifyArbitrationEscalated("00000000-0000-0000-0000-000000000000", "admin_escalated");
  await notifyArbitrationEscalated("00000000-0000-0000-0000-000000000000", "party_rejected");
  console.log("PASS - both reason values accepted without throwing");
}
main().catch((err) => {
  console.log("FAIL - threw:", err);
  process.exitCode = 1;
});
```

Run: `node_modules/.bin/tsx scripts/_verify-arbitration-escalated-wiring.ts`
Expected output: one `PASS` line, exit code 0.

- [ ] **Step 6: Delete the verification script**

```bash
rm scripts/_verify-arbitration-escalated-wiring.ts
```

- [ ] **Step 7: Typecheck**

```bash
npx tsc --noEmit
```
Expected: no output, exit code 0.

- [ ] **Step 8: Commit**

```bash
git add "app/api/admin/disputes/[transactionId]/route.ts" "app/api/disputes/[transactionId]/consent/route.ts"
git commit -m "Send arbitration-escalated email when admin escalates or a party rejects"
```

---

### Task 6: Fix the broken dashboard-link bug in the two already-shipped arbitration emails

**Files:**
- Modify: `app/api/admin/disputes/[transactionId]/route.ts:181-232` (`send_consent_request` action's email block)
- Modify: `app/api/disputes/[transactionId]/consent/route.ts:306-353` (`bothConsented` branch's email block)

**Interfaces:**
- Consumes: `resolveDashboardLinks` from `src/lib/arbitration-notifications.ts` (Task 2).

- [ ] **Step 1: Add the import to `app/api/admin/disputes/[transactionId]/route.ts`**

Alongside the import added in Task 5 Step 1, add:

```ts
import { resolveDashboardLinks } from "@/src/lib/arbitration-notifications";
```

(Both imports can be combined into one line: `import { notifyArbitrationEscalated, resolveDashboardLinks } from "@/src/lib/arbitration-notifications";` — use whichever form Task 5 already left in place.)

- [ ] **Step 2: Fix the `send_consent_request` email block**

Find this block (currently lines 181-232, inside the `send_consent_request` action):

```ts
      // Fire-and-forget emails to both parties
      const [buyer, seller] = await Promise.all([
        db.query.profiles.findFirst({ where: eq(profiles.id, transaction.buyer_id) }),
        db.query.profiles.findFirst({ where: eq(profiles.id, transaction.seller_id) }),
      ]);

      const actionLabel =
        actionType === "full_refund_buyer" ? "Full Refund to Buyer" : "Full Release to Seller";
      const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

      if (transaction.order_id) {
        const { Resend } = await import("resend");
        const { render } = await import("@react-email/render");
        const { default: ArbitrationConsentRequestEmail } = await import(
          "@/lib/email/templates/arbitration-consent-request"
        );
        const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
        if (resend) {
          await Promise.allSettled([
            buyer?.email
              ? resend.emails.send({
                  from: "Survex Arbitration <admin@survex.co.za>",
                  to: buyer.email,
                  subject: `[Action required] Consent requested: ${actionLabel}`,
                  html: await render(
                    ArbitrationConsentRequestEmail({
                      actionLabel,
                      role: "buyer",
                      notes: body.notes || undefined,
                      dashboardHref: `${baseUrl}/customer-dashboard/orders/${transaction.order_id}`,
                    }),
                  ),
                })
              : null,
            seller?.email
              ? resend.emails.send({
                  from: "Survex Arbitration <admin@survex.co.za>",
                  to: seller.email,
                  subject: `[Action required] Consent requested: ${actionLabel}`,
                  html: await render(
                    ArbitrationConsentRequestEmail({
                      actionLabel,
                      role: "seller",
                      notes: body.notes || undefined,
                      dashboardHref: `${baseUrl}/dashboard/orders/${transaction.order_id}`,
                    }),
                  ),
                })
              : null,
          ]);
        }
      }
```

Replace with:

```ts
      // Fire-and-forget emails to both parties
      const [buyer, seller] = await Promise.all([
        db.query.profiles.findFirst({ where: eq(profiles.id, transaction.buyer_id) }),
        db.query.profiles.findFirst({ where: eq(profiles.id, transaction.seller_id) }),
      ]);

      const actionLabel =
        actionType === "full_refund_buyer" ? "Full Refund to Buyer" : "Full Release to Seller";

      const links = await resolveDashboardLinks(transaction);

      if (links) {
        const { Resend } = await import("resend");
        const { render } = await import("@react-email/render");
        const { default: ArbitrationConsentRequestEmail } = await import(
          "@/lib/email/templates/arbitration-consent-request"
        );
        const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
        if (resend) {
          await Promise.allSettled([
            buyer?.email
              ? resend.emails.send({
                  from: "Survex Arbitration <admin@survex.co.za>",
                  to: buyer.email,
                  subject: `[Action required] Consent requested: ${actionLabel}`,
                  html: await render(
                    ArbitrationConsentRequestEmail({
                      actionLabel,
                      role: "buyer",
                      notes: body.notes || undefined,
                      dashboardHref: links.buyerHref,
                    }),
                  ),
                })
              : null,
            seller?.email
              ? resend.emails.send({
                  from: "Survex Arbitration <admin@survex.co.za>",
                  to: seller.email,
                  subject: `[Action required] Consent requested: ${actionLabel}`,
                  html: await render(
                    ArbitrationConsentRequestEmail({
                      actionLabel,
                      role: "seller",
                      notes: body.notes || undefined,
                      dashboardHref: links.sellerHref,
                    }),
                  ),
                })
              : null,
          ]);
        }
      }
```

(This removes the unused `baseUrl` local variable — it is no longer referenced anywhere else in this action block. The `if (transaction.order_id)` guard, which previously skipped this entire block for milestone transactions, is replaced by `if (links)`, which is `null` only when there is truly nothing to link to.)

- [ ] **Step 3: Add the import to `app/api/disputes/[transactionId]/consent/route.ts`**

Alongside the import added in Task 5 Step 3, add:

```ts
import { resolveDashboardLinks } from "@/src/lib/arbitration-notifications";
```

(Combine into one line with the Task 5 import if you prefer: `import { notifyArbitrationEscalated, resolveDashboardLinks } from "@/src/lib/arbitration-notifications";`)

- [ ] **Step 4: Fix the `bothConsented` email block**

Find this block (currently lines 306-353):

```ts
      // Notify both parties via email
      const [buyer, seller] = await Promise.all([
        db.query.profiles.findFirst({ where: eq(profiles.id, transaction.buyer_id) }),
        db.query.profiles.findFirst({ where: eq(profiles.id, transaction.seller_id) }),
      ]);

      const actionLabel =
        updated.action_type === "full_refund_buyer" ? "Full Refund to Buyer" : "Full Release to Seller";
      const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

      try {
        const { Resend } = await import("resend");
        const { render } = await import("@react-email/render");
        const { default: ArbitrationResolvedEmail } = await import(
          "@/lib/email/templates/arbitration-resolved"
        );
        const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
        if (resend && transaction.order_id) {
          await Promise.allSettled([
            buyer?.email
              ? resend.emails.send({
                  from: "Survex Arbitration <admin@survex.co.za>",
                  to: buyer.email,
                  subject: `Dispute resolved: ${actionLabel}`,
                  html: await render(
                    ArbitrationResolvedEmail({
                      actionLabel,
                      dashboardHref: `${baseUrl}/customer-dashboard/orders/${transaction.order_id}`,
                    }),
                  ),
                })
              : null,
            seller?.email
              ? resend.emails.send({
                  from: "Survex Arbitration <admin@survex.co.za>",
                  to: seller.email,
                  subject: `Dispute resolved: ${actionLabel}`,
                  html: await render(
                    ArbitrationResolvedEmail({
                      actionLabel,
                      dashboardHref: `${baseUrl}/dashboard/orders/${transaction.order_id}`,
                    }),
                  ),
                })
              : null,
          ]);
        }
      } catch {}
```

Replace with:

```ts
      // Notify both parties via email
      const [buyer, seller] = await Promise.all([
        db.query.profiles.findFirst({ where: eq(profiles.id, transaction.buyer_id) }),
        db.query.profiles.findFirst({ where: eq(profiles.id, transaction.seller_id) }),
      ]);

      const actionLabel =
        updated.action_type === "full_refund_buyer" ? "Full Refund to Buyer" : "Full Release to Seller";

      try {
        const links = await resolveDashboardLinks(transaction);
        if (links) {
          const { Resend } = await import("resend");
          const { render } = await import("@react-email/render");
          const { default: ArbitrationResolvedEmail } = await import(
            "@/lib/email/templates/arbitration-resolved"
          );
          const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
          if (resend) {
            await Promise.allSettled([
              buyer?.email
                ? resend.emails.send({
                    from: "Survex Arbitration <admin@survex.co.za>",
                    to: buyer.email,
                    subject: `Dispute resolved: ${actionLabel}`,
                    html: await render(
                      ArbitrationResolvedEmail({
                        actionLabel,
                        dashboardHref: links.buyerHref,
                      }),
                    ),
                  })
                : null,
              seller?.email
                ? resend.emails.send({
                    from: "Survex Arbitration <admin@survex.co.za>",
                    to: seller.email,
                    subject: `Dispute resolved: ${actionLabel}`,
                    html: await render(
                      ArbitrationResolvedEmail({
                        actionLabel,
                        dashboardHref: links.sellerHref,
                      }),
                    ),
                  })
                : null,
            ]);
          }
        }
      } catch {}
```

- [ ] **Step 5: Typecheck**

```bash
npx tsc --noEmit
```
Expected: no output, exit code 0.

- [ ] **Step 6: Confirm the old hardcoded order-link pattern is gone from both fixed blocks**

```bash
grep -n "customer-dashboard/orders/\${transaction.order_id}\|dashboard/orders/\${transaction.order_id}" "app/api/admin/disputes/[transactionId]/route.ts" "app/api/disputes/[transactionId]/consent/route.ts"
```
Expected: no output (empty) — both hardcoded order-link template strings have been replaced by `links.buyerHref`/`links.sellerHref`.

- [ ] **Step 7: Commit**

```bash
git add "app/api/admin/disputes/[transactionId]/route.ts" "app/api/disputes/[transactionId]/consent/route.ts"
git commit -m "Fix broken dashboard link for service-milestone transactions in existing arbitration emails"
```

---

### Task 7: Final verification

**Files:** none (verification only)

- [ ] **Step 1: Confirm no leftover verification scripts or stray references**

```bash
test -f scripts/_verify-arbitration-email.tsx && echo "LEFTOVER — FAIL" || echo "clean — OK"
test -f scripts/_verify-arbitration-notifications.ts && echo "LEFTOVER — FAIL" || echo "clean — OK"
test -f scripts/_verify-arbitration-escalated-wiring.ts && echo "LEFTOVER — FAIL" || echo "clean — OK"
git status --porcelain scripts/
grep -rln "notifyArbitrationStarted" actions/ src/ app/ components/ lib/ workers/
```
Expected: three "clean — OK" lines, no `git status` output, and the final `grep` returns no output (empty — confirms the retired function has no remaining references anywhere).

- [ ] **Step 2: Confirm every new email call site is present**

```bash
grep -n "notifyArbitrationOpened" src/lib/escrow-transactions.ts workers/tradesafe-worker.ts
grep -n "notifyArbitrationEscalated" "app/api/admin/disputes/[transactionId]/route.ts" "app/api/disputes/[transactionId]/consent/route.ts"
```
Expected: `notifyArbitrationOpened` appears 4 times across the two files (3 call sites + 1 import in `escrow-transactions.ts`; 2 lines — 1 require + 1 call — in the worker); `notifyArbitrationEscalated` appears once as a call in each of the two route files (plus their import lines).

- [ ] **Step 3: Typecheck**

```bash
npx tsc --noEmit
```
Expected: no output, exit code 0.

- [ ] **Step 4: Build**

```bash
npm run build
```
Expected: build completes successfully (`✓ Compiled successfully`).

- [ ] **Step 5: Commit (only if Steps 1–4 required any fixes)**

```bash
git add -A
git commit -m "Fix issues found during final arbitration-email verification"
```

If Steps 1–4 all passed cleanly with no fixes needed, skip this step — there is nothing to commit.
