# Email Styling Consolidation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every email Survex sends renders through one shared, brand-correct layout, eliminating the four divergent visual systems currently in the codebase.

**Architecture:** A new `lib/email/theme.ts` (brand hex tokens + shared style objects) and `lib/email/components/EmailLayout.tsx` (shared React Email wrapper) become the single source of truth. All 15 existing React Email templates are rewired onto them; the 3 raw-HTML senders (`order-notifications.ts`, the in-transit route, the two admin/dispute routes) are converted to React Email components using the same layout; the duplicate welcome email is resolved to one canonical version.

**Tech Stack:** React Email (`@react-email/components` `^1.0.8`, `@react-email/render` `^1.0.8`), Resend (`^6.12.2`), TypeScript, `tsx` (already a devDependency) for running verification scripts.

## Global Constraints

- Brand hex tokens (derived from `app/globals.css`, oklch → hex — do not recompute, use these exact values):
  - `primary` = `#155dfc` (neutral/informational accent + CTA default)
  - `foreground` = `#0a0a0a` (headings + body paragraph text)
  - `mutedForeground` = `#6f737a` (footer, table labels, de-emphasized text)
  - `cardBorder` = `#e4e6ea` (card border, `Hr` dividers)
  - `destructive` = `#e7000b` (disputes/escalation accent)
  - `success` = `#00a63e` (positive/completed accent)
  - `warning` = `#fc9a00` (pending/action-needed accent)
  - `background` = `#f9fafc` (email body background)
- Card shell: `640px` max-width, `20px` border radius, `1px solid #e4e6ea` border, white background, `40px 24px 48px` padding — this is what the majority of existing templates already use; keep it.
- Font stack (already used everywhere, keep verbatim): `'-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Oxygen-Sans,Ubuntu,Cantarell,"Helvetica Neue",sans-serif'`
- Canonical footer copy (used by every email, no exceptions): `"Survex — South Africa's escrow-protected marketplace. If you did not expect this message, you can safely ignore it."`
- Semantic accent mapping (apply to every template's eyebrow + CTA button color):
  - **primary** — welcome, new message, quote sent, order dispatched, new order (seller), delivery started
  - **success** — payment confirmed, funds released, delivery accepted, cancellation approved+refunded, quote accepted, arbitration resolved
  - **warning** — delivery awaiting confirmation, cancellation requested, milestone cancelled, quote declined, arbitration consent required
  - **destructive** — dispute opened/raised, arbitration escalated
- No test runner exists in this repo. Verification = a throwaway `tsx` script per task (never `git add`-ed) plus, in the final task, `npx tsc --noEmit` and `npm run build`.
- Run verification scripts with the local binary directly — `node_modules/.bin/tsx <path>` (not `npx tsx`, which can stall in this environment on first invocation).
- This repo's `.env` has `RESEND_API_KEY` set but templates must never be sent for real during verification — verification only calls `render()` to produce HTML strings, never `resend.emails.send()`.

---

## File Structure Overview

| File | Responsibility |
|---|---|
| `lib/email/theme.ts` | Brand color tokens + shared inline style objects/helpers |
| `lib/email/components/EmailLayout.tsx` | Shared `Html/Head/Preview/Tailwind/Body/Container` shell + eyebrow + footer |
| `lib/email/templates/*.tsx` (11 existing) | Rewired onto `EmailLayout` |
| `components/emails/*.tsx` (4 kept, 1 deleted) | Rewired onto `EmailLayout`; `welcome.tsx` deleted |
| `lib/email/templates/order-update.tsx` (new) | Generic template backing all 10 `order-notifications.ts` senders |
| `components/emails/escrow-in-transit.tsx` (new) | Replaces the unstyled inline HTML in the in-transit route |
| `lib/email/templates/arbitration-consent-request.tsx` (new) | Replaces inline HTML in admin dispute route |
| `lib/email/templates/arbitration-resolved.tsx` (new) | Replaces inline HTML in consent route |

---

### Task 1: Shared theme + EmailLayout foundation

**Files:**
- Create: `lib/email/theme.ts`
- Create: `lib/email/components/EmailLayout.tsx`

**Interfaces:**
- Produces: `EmailAccent` type (`"primary" | "success" | "warning" | "destructive"`); `colors` object; `fontFamily`, `main`, `container`, `title`, `paragraph`, `mutedText`, `hr`, `footerText`, `buttonRow`, `FOOTER_COPY` style constants; `eyebrowStyle(accent: EmailAccent)` and `buttonStyle(accent: EmailAccent)` helper functions — all from `lib/email/theme.ts`. Default export `EmailLayout` component from `lib/email/components/EmailLayout.tsx` with props `{ preview: string; eyebrowLabel?: string; accent: EmailAccent; children: React.ReactNode }`.

- [ ] **Step 1: Create `lib/email/theme.ts`**

```ts
export type EmailAccent = "primary" | "success" | "warning" | "destructive";

export const colors = {
  background: "#f9fafc",
  cardBackground: "#ffffff",
  cardBorder: "#e4e6ea",
  foreground: "#0a0a0a",
  mutedForeground: "#6f737a",
  primary: "#155dfc",
  success: "#00a63e",
  warning: "#fc9a00",
  destructive: "#e7000b",
} as const;

const accentColor: Record<EmailAccent, string> = {
  primary: colors.primary,
  success: colors.success,
  warning: colors.warning,
  destructive: colors.destructive,
};

export const fontFamily =
  '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Oxygen-Sans,Ubuntu,Cantarell,"Helvetica Neue",sans-serif';

export const FOOTER_COPY =
  "Survex — South Africa's escrow-protected marketplace. If you did not expect this message, you can safely ignore it.";

export const main = {
  backgroundColor: colors.background,
  fontFamily,
};

export const container = {
  margin: "0 auto",
  padding: "40px 24px 48px",
  maxWidth: "640px",
  backgroundColor: colors.cardBackground,
  borderRadius: "20px",
  border: `1px solid ${colors.cardBorder}`,
};

export function eyebrowStyle(accent: EmailAccent) {
  return {
    color: accentColor[accent],
    fontSize: "12px",
    fontWeight: "700",
    letterSpacing: "0.08em",
    textTransform: "uppercase" as const,
    margin: "0 0 12px",
  };
}

export const title = {
  fontSize: "28px",
  lineHeight: "36px",
  fontWeight: "700",
  color: colors.foreground,
  margin: "0 0 16px",
};

export const paragraph = {
  fontSize: "16px",
  lineHeight: "26px",
  color: colors.foreground,
  margin: "16px 0",
};

export const mutedText = {
  fontSize: "13px",
  color: colors.mutedForeground,
  margin: "0 0 16px",
};

export const hr = {
  borderColor: colors.cardBorder,
  margin: "28px 0 16px",
};

export const footerText = {
  color: colors.mutedForeground,
  fontSize: "12px",
  lineHeight: "18px",
  margin: "0",
};

export const buttonRow = { margin: "28px 0" };

export function buttonStyle(accent: EmailAccent) {
  return {
    backgroundColor: accentColor[accent],
    borderRadius: "10px",
    color: "#ffffff",
    fontSize: "16px",
    fontWeight: "700",
    textDecoration: "none",
    display: "inline-block",
    padding: "14px 24px",
  } as const;
}
```

- [ ] **Step 2: Create `lib/email/components/EmailLayout.tsx`**

```tsx
import * as React from "react";
import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Preview,
  Tailwind,
  Text,
} from "@react-email/components";
import {
  container,
  eyebrowStyle,
  FOOTER_COPY,
  footerText,
  hr,
  main,
  type EmailAccent,
} from "@/lib/email/theme";

interface EmailLayoutProps {
  preview: string;
  eyebrowLabel?: string;
  accent: EmailAccent;
  children: React.ReactNode;
}

export default function EmailLayout({
  preview,
  eyebrowLabel = "Survex",
  accent,
  children,
}: EmailLayoutProps) {
  return (
    <Html>
      <Head />
      <Preview>{preview}</Preview>
      <Tailwind>
        <Body style={main}>
          <Container style={container}>
            <Text style={eyebrowStyle(accent)}>{eyebrowLabel}</Text>
            {children}
            <Hr style={hr} />
            <Text style={footerText}>{FOOTER_COPY}</Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
```

- [ ] **Step 3: Write and run a verification script**

Create `scripts/_verify-email.tsx` (temporary — do not `git add` this file):

```tsx
import { render } from "@react-email/render";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { Text } from "@react-email/components";

async function main() {
  const html = await render(
    <EmailLayout preview="Test preview" accent="success">
      <Text>Hello world</Text>
    </EmailLayout>,
  );
  const checks = [
    ["has success accent color", html.includes("#00a63e")],
    ["has card border color", html.includes("#e4e6ea")],
    ["has footer copy", html.includes("If you did not expect this message")],
    ["no old teal color", !html.includes("#0f766e")],
  ] as const;
  for (const [label, ok] of checks) {
    console.log(ok ? "PASS" : "FAIL", "-", label);
    if (!ok) process.exitCode = 1;
  }
}
main();
```

Run: `node_modules/.bin/tsx scripts/_verify-email.tsx`
Expected output: four `PASS` lines, exit code 0.

- [ ] **Step 4: Delete the verification script**

```bash
rm scripts/_verify-email.tsx
```

- [ ] **Step 5: Commit**

```bash
git add lib/email/theme.ts lib/email/components/EmailLayout.tsx
git commit -m "Add shared email theme and layout components"
```

---

### Task 2: Resolve the duplicate welcome email

**Files:**
- Modify: `lib/email/templates/welcome.tsx`
- Modify: `app/api/emails/welcome/route.ts`
- Delete: `components/emails/welcome.tsx`

**Interfaces:**
- Consumes: `EmailLayout`, `theme.ts` exports from Task 1.
- Produces: `WelcomeSurvexEmail(props: { name: string })` (default export, unchanged signature) — consumed by `app/api/emails/welcome/route.ts` and by the pre-existing `lib/email/send-email.ts` `sendWelcomeEmail()` (no change needed there, it already imports this file).

- [ ] **Step 1: Rewrite `lib/email/templates/welcome.tsx` onto `EmailLayout`**

```tsx
import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, paragraph, title } from "@/lib/email/theme";

interface WelcomeSurvexEmailProps {
  name: string;
}

export default function WelcomeSurvexEmail({ name }: WelcomeSurvexEmailProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

  return (
    <EmailLayout
      preview="Welcome to Survex — South Africa's escrow-protected marketplace"
      accent="primary"
    >
      <Text style={title}>Welcome, {name}!</Text>
      <Text style={paragraph}>
        You&apos;re now part of Survex — South Africa&apos;s marketplace where
        every transaction is protected by escrow. Browse services, connect
        with businesses, and pay with confidence knowing your funds are only
        released once you&apos;re satisfied.
      </Text>
      <Text style={paragraph}>
        Get started by completing your profile or browsing listings near you.
      </Text>
      <Section style={buttonRow}>
        <Button style={buttonStyle("primary")} href={`${baseUrl}/browse`}>
          Browse listings
        </Button>
      </Section>
    </EmailLayout>
  );
}
```

- [ ] **Step 2: Rewrite `app/api/emails/welcome/route.ts` to use `WelcomeSurvexEmail`**

```ts
import { render } from "@react-email/render";
import WelcomeSurvexEmail from "@/lib/email/templates/welcome";
import { getResend, FROM } from "@/lib/email/resend";

export async function POST(request: Request) {
  try {
    const { firstName, email } = await request.json();
    const resend = getResend();
    if (!resend) {
      return Response.json({ success: true, skipped: true });
    }

    const html = await render(WelcomeSurvexEmail({ name: firstName }));
    const data = await resend.emails.send({
      from: FROM,
      to: [email],
      subject: "Welcome to Survex!",
      html,
    });

    return Response.json(data);
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Unknown error occurred",
      },
      { status: 500 },
    );
  }
}
```

- [ ] **Step 3: Delete `components/emails/welcome.tsx`**

```bash
rm "components/emails/welcome.tsx"
```

- [ ] **Step 4: Write and run a verification script**

Create `scripts/_verify-email.tsx` (temporary):

```tsx
import { render } from "@react-email/render";
import WelcomeSurvexEmail from "@/lib/email/templates/welcome";

async function main() {
  const html = await render(WelcomeSurvexEmail({ name: "Jane" }));
  const checks = [
    ["has primary accent color", html.includes("#155dfc")],
    ["greets by name", html.includes("Welcome, Jane!")],
    ["no old teal color", !html.includes("#0f766e")],
    ["no old dark-green button", !html.includes("#065f46")],
  ] as const;
  for (const [label, ok] of checks) {
    console.log(ok ? "PASS" : "FAIL", "-", label);
    if (!ok) process.exitCode = 1;
  }
}
main();
```

Run: `node_modules/.bin/tsx scripts/_verify-email.tsx`
Expected output: four `PASS` lines, exit code 0.

- [ ] **Step 5: Delete the verification script**

```bash
rm scripts/_verify-email.tsx
```

- [ ] **Step 6: Commit**

```bash
git add lib/email/templates/welcome.tsx app/api/emails/welcome/route.ts
git add -u components/emails/welcome.tsx
git commit -m "Consolidate duplicate welcome email onto shared layout"
```

---

### Task 3: Migrate order & quote templates (5 files)

**Files:**
- Modify: `lib/email/templates/service-message.tsx`
- Modify: `lib/email/templates/order-receipt-buyer.tsx`
- Modify: `lib/email/templates/order-new-seller.tsx`
- Modify: `lib/email/templates/quote-sent.tsx`
- Modify: `lib/email/templates/quote-response.tsx`

**Interfaces:**
- Consumes: `EmailLayout`, theme exports from Task 1. All five keep their existing default-export function names and prop signatures unchanged (consumed by `lib/email/send-email.ts`, already reading these files — no changes needed there).

- [ ] **Step 1: Rewrite `lib/email/templates/service-message.tsx`**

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

interface ServiceMessageEmailProps {
  senderName: string;
  messageBody: string;
  conversationId: string;
  role: "buyer" | "seller";
  listingTitle?: string;
}

export default function ServiceMessageEmail({
  senderName,
  messageBody,
  conversationId,
  role,
  listingTitle,
}: ServiceMessageEmailProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const chatUrl =
    role === "seller"
      ? `${baseUrl}/dashboard/chats/${conversationId}`
      : `${baseUrl}/customer-dashboard/chats/${conversationId}`;

  const preview = messageBody.slice(0, 90);

  return (
    <EmailLayout preview={`${senderName}: ${preview}`} accent="primary">
      <Text style={title}>
        New message{listingTitle ? ` about ${listingTitle}` : ""}
      </Text>
      <Text style={paragraph}>
        <strong>{senderName}</strong> sent you a message:
      </Text>
      <div style={quote}>
        <Text style={quoteText}>
          {messageBody.length > 300
            ? `${messageBody.slice(0, 300)}…`
            : messageBody}
        </Text>
      </div>
      <Text style={paragraph}>
        Reply through your dashboard to keep the conversation on-platform.
      </Text>
      <Section style={buttonRow}>
        <Button style={buttonStyle("primary")} href={chatUrl}>
          Open conversation
        </Button>
      </Section>
    </EmailLayout>
  );
}

const quote = {
  margin: "0 0 16px",
  padding: "16px 20px",
  backgroundColor: colors.background,
  borderLeft: `3px solid ${colors.primary}`,
  borderRadius: "4px",
};

const quoteText = {
  fontSize: "15px",
  lineHeight: "24px",
  color: colors.foreground,
  fontStyle: "italic" as const,
  margin: "0",
};
```

- [ ] **Step 2: Rewrite `lib/email/templates/order-receipt-buyer.tsx`**

```tsx
import * as React from "react";
import {
  Button,
  Column,
  Hr,
  Row,
  Section,
  Text,
} from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import {
  buttonRow,
  buttonStyle,
  colors,
  mutedText,
  paragraph,
  title,
} from "@/lib/email/theme";

export interface OrderLineItem {
  title: string;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
}

interface OrderReceiptBuyerEmailProps {
  orderId: string;
  businessName: string;
  items: OrderLineItem[];
  total: string;
  deliveryAddress?: string;
}

export default function OrderReceiptBuyerEmail({
  orderId,
  businessName,
  items,
  total,
  deliveryAddress,
}: OrderReceiptBuyerEmailProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const shortId = orderId.slice(0, 8);

  return (
    <EmailLayout
      preview={`Your order from ${businessName} is confirmed — ref ${shortId}`}
      accent="success"
    >
      <Text style={title}>Order confirmed</Text>
      <Text style={paragraph}>
        Your payment is secured in escrow. Here is your receipt from{" "}
        <strong>{businessName}</strong>.
      </Text>

      <Section style={tableSection}>
        <Row style={tableHeader}>
          <Column style={colItem}><Text style={headerText}>Item</Text></Column>
          <Column style={colQty}><Text style={headerText}>Qty</Text></Column>
          <Column style={colPrice}><Text style={headerTextRight}>Total</Text></Column>
        </Row>
        <Hr style={divider} />
        {items.map((item, i) => (
          <Row key={i} style={tableRow}>
            <Column style={colItem}>
              <Text style={cellText}>{item.title}</Text>
            </Column>
            <Column style={colQty}>
              <Text style={cellText}>{item.quantity}</Text>
            </Column>
            <Column style={colPrice}>
              <Text style={cellTextRight}>R {item.lineTotal}</Text>
            </Column>
          </Row>
        ))}
        <Hr style={divider} />
        <Row style={tableRow}>
          <Column style={colItem}><Text style={totalLabel}>Total</Text></Column>
          <Column style={colQty}></Column>
          <Column style={colPrice}><Text style={totalValue}>R {total}</Text></Column>
        </Row>
      </Section>

      {deliveryAddress && (
        <Text style={paragraph}>
          <strong>Delivery address:</strong> {deliveryAddress}
        </Text>
      )}

      <Text style={mutedText}>Order ref: {shortId}</Text>

      <Text style={paragraph}>
        The seller has been notified. You will receive a notification when
        your order is dispatched. Funds are only released once you confirm
        delivery.
      </Text>

      <Section style={buttonRow}>
        <Button
          style={buttonStyle("success")}
          href={`${baseUrl}/customer-dashboard/orders/${orderId}`}
        >
          Track your order
        </Button>
      </Section>
    </EmailLayout>
  );
}

const tableSection = {
  margin: "24px 0",
  backgroundColor: colors.background,
  borderRadius: "10px",
  padding: "4px 16px",
  border: `1px solid ${colors.cardBorder}`,
};

const tableHeader = { margin: "0" };
const tableRow = { margin: "0" };

const headerText = {
  fontSize: "12px",
  fontWeight: "700",
  color: colors.mutedForeground,
  textTransform: "uppercase" as const,
  letterSpacing: "0.05em",
  margin: "12px 0",
};

const headerTextRight = { ...headerText, textAlign: "right" as const };

const cellText = {
  fontSize: "15px",
  color: colors.foreground,
  margin: "10px 0",
};

const cellTextRight = { ...cellText, textAlign: "right" as const };

const totalLabel = {
  fontSize: "15px",
  fontWeight: "700",
  color: colors.foreground,
  margin: "12px 0",
};

const totalValue = {
  fontSize: "15px",
  fontWeight: "700",
  color: colors.success,
  textAlign: "right" as const,
  margin: "12px 0",
};

const colItem = { width: "55%" };
const colQty = { width: "15%" };
const colPrice = { width: "30%" };

const divider = { borderColor: colors.cardBorder, margin: "4px 0" };
```

- [ ] **Step 3: Rewrite `lib/email/templates/order-new-seller.tsx`**

```tsx
import * as React from "react";
import {
  Button,
  Column,
  Hr,
  Row,
  Section,
  Text,
} from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import {
  buttonRow,
  buttonStyle,
  colors,
  mutedText,
  paragraph,
  title,
} from "@/lib/email/theme";

export interface OrderLineItem {
  title: string;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
}

interface OrderNewSellerEmailProps {
  orderId: string;
  buyerName: string;
  items: OrderLineItem[];
  total: string;
}

export default function OrderNewSellerEmail({
  orderId,
  buyerName,
  items,
  total,
}: OrderNewSellerEmailProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const shortId = orderId.slice(0, 8);

  return (
    <EmailLayout
      preview={`New order from ${buyerName} — ref ${shortId}`}
      accent="primary"
    >
      <Text style={title}>New order received</Text>
      <Text style={paragraph}>
        <strong>{buyerName}</strong> has placed an order. Payment is secured
        in escrow and will be released once the buyer confirms delivery.
      </Text>

      <Section style={tableSection}>
        <Row style={tableHeader}>
          <Column style={colItem}><Text style={headerText}>Item</Text></Column>
          <Column style={colQty}><Text style={headerText}>Qty</Text></Column>
          <Column style={colPrice}><Text style={headerTextRight}>Total</Text></Column>
        </Row>
        <Hr style={divider} />
        {items.map((item, i) => (
          <Row key={i} style={tableRow}>
            <Column style={colItem}>
              <Text style={cellText}>{item.title}</Text>
            </Column>
            <Column style={colQty}>
              <Text style={cellText}>{item.quantity}</Text>
            </Column>
            <Column style={colPrice}>
              <Text style={cellTextRight}>R {item.lineTotal}</Text>
            </Column>
          </Row>
        ))}
        <Hr style={divider} />
        <Row style={tableRow}>
          <Column style={colItem}><Text style={totalLabel}>Total</Text></Column>
          <Column style={colQty}></Column>
          <Column style={colPrice}><Text style={totalValue}>R {total}</Text></Column>
        </Row>
      </Section>

      <Text style={mutedText}>Order ref: {shortId}</Text>

      <Text style={paragraph}>
        Prepare and dispatch the order, then mark it as dispatched in your
        dashboard. Funds are released after the buyer confirms receipt.
      </Text>

      <Section style={buttonRow}>
        <Button
          style={buttonStyle("primary")}
          href={`${baseUrl}/dashboard/orders/${orderId}`}
        >
          View order
        </Button>
      </Section>
    </EmailLayout>
  );
}

const tableSection = {
  margin: "24px 0",
  backgroundColor: colors.background,
  borderRadius: "10px",
  padding: "4px 16px",
  border: `1px solid ${colors.cardBorder}`,
};

const tableHeader = { margin: "0" };
const tableRow = { margin: "0" };

const headerText = {
  fontSize: "12px",
  fontWeight: "700",
  color: colors.mutedForeground,
  textTransform: "uppercase" as const,
  letterSpacing: "0.05em",
  margin: "12px 0",
};

const headerTextRight = { ...headerText, textAlign: "right" as const };

const cellText = { fontSize: "15px", color: colors.foreground, margin: "10px 0" };
const cellTextRight = { ...cellText, textAlign: "right" as const };

const totalLabel = {
  fontSize: "15px",
  fontWeight: "700",
  color: colors.foreground,
  margin: "12px 0",
};

const totalValue = {
  fontSize: "15px",
  fontWeight: "700",
  color: colors.primary,
  textAlign: "right" as const,
  margin: "12px 0",
};

const colItem = { width: "55%" };
const colQty = { width: "15%" };
const colPrice = { width: "30%" };
const divider = { borderColor: colors.cardBorder, margin: "4px 0" };
```

- [ ] **Step 4: Rewrite `lib/email/templates/quote-sent.tsx`**

```tsx
import * as React from "react";
import {
  Button,
  Column,
  Hr,
  Row,
  Section,
  Text,
} from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import {
  buttonRow,
  buttonStyle,
  colors,
  paragraph,
  title,
} from "@/lib/email/theme";

export interface QuoteLineItem {
  description: string;
  quantity: string;
  unitPrice: string;
  lineTotal: string;
}

export interface QuoteMilestone {
  title: string;
  amount: string;
}

interface QuoteSentEmailProps {
  conversationId: string;
  businessName: string;
  total: string;
  lineItems: QuoteLineItem[];
  milestones: QuoteMilestone[];
  notes?: string;
}

export default function QuoteSentEmail({
  conversationId,
  businessName,
  total,
  lineItems,
  milestones,
  notes,
}: QuoteSentEmailProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const chatUrl = `${baseUrl}/customer-dashboard/chats/${conversationId}`;

  return (
    <EmailLayout
      preview={`${businessName} sent you a quote for R ${total}`}
      accent="primary"
    >
      <Text style={title}>You received a quote</Text>
      <Text style={paragraph}>
        <strong>{businessName}</strong> has sent you a quote. Review the
        details below and accept or decline from your dashboard.
      </Text>

      <Text style={sectionLabel}>Quote breakdown</Text>
      <Section style={tableSection}>
        <Row>
          <Column style={colDesc}><Text style={headerText}>Item</Text></Column>
          <Column style={colQty}><Text style={headerText}>Qty</Text></Column>
          <Column style={colPrice}><Text style={headerTextRight}>Total</Text></Column>
        </Row>
        <Hr style={divider} />
        {lineItems.map((item, i) => (
          <Row key={i}>
            <Column style={colDesc}><Text style={cellText}>{item.description}</Text></Column>
            <Column style={colQty}><Text style={cellText}>{item.quantity}</Text></Column>
            <Column style={colPrice}><Text style={cellTextRight}>R {item.lineTotal}</Text></Column>
          </Row>
        ))}
        <Hr style={divider} />
        <Row>
          <Column style={colDesc}><Text style={totalLabel}>Total</Text></Column>
          <Column style={colQty}></Column>
          <Column style={colPrice}><Text style={totalValue}>R {total}</Text></Column>
        </Row>
      </Section>

      {milestones.length > 0 && (
        <>
          <Text style={sectionLabel}>Payment milestones</Text>
          <Section style={milestoneSection}>
            {milestones.map((m, i) => (
              <Row key={i} style={milestoneRow}>
                <Column><Text style={cellText}>{m.title}</Text></Column>
                <Column><Text style={milestoneAmount}>R {m.amount}</Text></Column>
              </Row>
            ))}
          </Section>
        </>
      )}

      {notes && (
        <Text style={paragraph}>
          <strong>Notes from {businessName}:</strong> {notes}
        </Text>
      )}

      <Section style={buttonRow}>
        <Button style={buttonStyle("primary")} href={chatUrl}>
          Review quote
        </Button>
      </Section>
    </EmailLayout>
  );
}

const sectionLabel = {
  fontSize: "13px",
  fontWeight: "700",
  color: colors.mutedForeground,
  textTransform: "uppercase" as const,
  letterSpacing: "0.05em",
  margin: "24px 0 8px",
};

const tableSection = {
  backgroundColor: colors.background,
  borderRadius: "10px",
  padding: "4px 16px",
  border: `1px solid ${colors.cardBorder}`,
  marginBottom: "8px",
};

const milestoneSection = {
  backgroundColor: "#f0fdf4",
  borderRadius: "10px",
  padding: "4px 16px",
  border: "1px solid #bbf7d0",
  marginBottom: "8px",
};

const milestoneRow = { margin: "0" };

const headerText = {
  fontSize: "12px",
  fontWeight: "700",
  color: colors.mutedForeground,
  textTransform: "uppercase" as const,
  letterSpacing: "0.05em",
  margin: "12px 0",
};

const headerTextRight = { ...headerText, textAlign: "right" as const };

const cellText = {
  fontSize: "15px",
  color: colors.foreground,
  margin: "10px 0",
};

const cellTextRight = { ...cellText, textAlign: "right" as const };

const milestoneAmount = {
  fontSize: "15px",
  fontWeight: "600",
  color: colors.success,
  textAlign: "right" as const,
  margin: "10px 0",
};

const totalLabel = {
  fontSize: "15px",
  fontWeight: "700",
  color: colors.foreground,
  margin: "12px 0",
};

const totalValue = {
  fontSize: "15px",
  fontWeight: "700",
  color: colors.primary,
  textAlign: "right" as const,
  margin: "12px 0",
};

const colDesc = { width: "55%" };
const colQty = { width: "15%" };
const colPrice = { width: "30%" };
const divider = { borderColor: colors.cardBorder, margin: "4px 0" };
```

- [ ] **Step 5: Rewrite `lib/email/templates/quote-response.tsx`**

```tsx
import * as React from "react";
import {
  Button,
  Column,
  Hr,
  Row,
  Section,
  Text,
} from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import {
  buttonRow,
  buttonStyle,
  colors,
  paragraph,
  title,
} from "@/lib/email/theme";

export interface QuoteLineItem {
  description: string;
  quantity: string;
  unitPrice: string;
  lineTotal: string;
}

export interface QuoteMilestone {
  title: string;
  amount: string;
}

interface QuoteResponseEmailProps {
  action: "accepted" | "declined";
  role: "buyer" | "seller";
  conversationId: string;
  total: string;
  lineItems: QuoteLineItem[];
  milestones: QuoteMilestone[];
  buyerName?: string;
  businessName?: string;
}

export default function QuoteResponseEmail({
  action,
  role,
  conversationId,
  total,
  lineItems,
  milestones,
  buyerName,
  businessName,
}: QuoteResponseEmailProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const chatUrl =
    role === "seller"
      ? `${baseUrl}/dashboard/chats/${conversationId}`
      : `${baseUrl}/customer-dashboard/chats/${conversationId}`;

  const isAccepted = action === "accepted";
  const accent = isAccepted ? "success" : "warning";

  const titleText = () => {
    if (role === "seller") {
      return isAccepted
        ? `${buyerName ?? "The buyer"} accepted your quote`
        : `${buyerName ?? "The buyer"} declined your quote`;
    }
    return isAccepted ? "You accepted the quote" : "You declined the quote";
  };

  const bodyText = () => {
    if (role === "seller" && isAccepted) {
      return `${buyerName ?? "The buyer"} has accepted your quote and escrow checkout has been initiated for the first milestone. You will be notified when payment is confirmed.`;
    }
    if (role === "seller" && !isAccepted) {
      return `${buyerName ?? "The buyer"} has declined your quote. You can send a revised quote from the conversation.`;
    }
    if (role === "buyer" && isAccepted) {
      return `You accepted the quote from ${businessName ?? "the business"}. Escrow checkout has been initiated — complete payment to unlock the first milestone.`;
    }
    return `You declined the quote from ${businessName ?? "the business"}. You can request changes or continue the conversation.`;
  };

  return (
    <EmailLayout preview={titleText()} accent={accent}>
      <Text style={title}>{titleText()}</Text>
      <Text style={paragraph}>{bodyText()}</Text>

      <Text style={sectionLabel}>Quote summary</Text>
      <Section style={tableSection}>
        <Row>
          <Column style={colDesc}><Text style={headerText}>Item</Text></Column>
          <Column style={colQty}><Text style={headerText}>Qty</Text></Column>
          <Column style={colPrice}><Text style={headerTextRight}>Total</Text></Column>
        </Row>
        <Hr style={divider} />
        {lineItems.map((item, i) => (
          <Row key={i}>
            <Column style={colDesc}><Text style={cellText}>{item.description}</Text></Column>
            <Column style={colQty}><Text style={cellText}>{item.quantity}</Text></Column>
            <Column style={colPrice}><Text style={cellTextRight}>R {item.lineTotal}</Text></Column>
          </Row>
        ))}
        <Hr style={divider} />
        <Row>
          <Column style={colDesc}><Text style={totalLabel}>Total</Text></Column>
          <Column style={colQty}></Column>
          <Column style={colPrice}><Text style={totalValue}>R {total}</Text></Column>
        </Row>
      </Section>

      {milestones.length > 0 && isAccepted && (
        <>
          <Text style={sectionLabel}>Payment milestones</Text>
          <Section style={milestoneSection}>
            {milestones.map((m, i) => (
              <Row key={i}>
                <Column><Text style={cellText}>{m.title}</Text></Column>
                <Column><Text style={milestoneAmount}>R {m.amount}</Text></Column>
              </Row>
            ))}
          </Section>
        </>
      )}

      <Section style={buttonRow}>
        <Button style={buttonStyle(accent)} href={chatUrl}>
          Open conversation
        </Button>
      </Section>
    </EmailLayout>
  );
}

const sectionLabel = {
  fontSize: "13px",
  fontWeight: "700",
  color: colors.mutedForeground,
  textTransform: "uppercase" as const,
  letterSpacing: "0.05em",
  margin: "24px 0 8px",
};

const tableSection = {
  backgroundColor: colors.background,
  borderRadius: "10px",
  padding: "4px 16px",
  border: `1px solid ${colors.cardBorder}`,
  marginBottom: "8px",
};

const milestoneSection = {
  backgroundColor: "#f0fdf4",
  borderRadius: "10px",
  padding: "4px 16px",
  border: "1px solid #bbf7d0",
  marginBottom: "8px",
};

const headerText = {
  fontSize: "12px",
  fontWeight: "700",
  color: colors.mutedForeground,
  textTransform: "uppercase" as const,
  letterSpacing: "0.05em",
  margin: "12px 0",
};

const headerTextRight = { ...headerText, textAlign: "right" as const };

const cellText = { fontSize: "15px", color: colors.foreground, margin: "10px 0" };
const cellTextRight = { ...cellText, textAlign: "right" as const };

const milestoneAmount = {
  fontSize: "15px",
  fontWeight: "600",
  color: colors.success,
  textAlign: "right" as const,
  margin: "10px 0",
};

const totalLabel = {
  fontSize: "15px",
  fontWeight: "700",
  color: colors.foreground,
  margin: "12px 0",
};

const totalValue = {
  fontSize: "15px",
  fontWeight: "700",
  color: colors.primary,
  textAlign: "right" as const,
  margin: "12px 0",
};

const colDesc = { width: "55%" };
const colQty = { width: "15%" };
const colPrice = { width: "30%" };
const divider = { borderColor: colors.cardBorder, margin: "4px 0" };
```

- [ ] **Step 6: Write and run a verification script**

Create `scripts/_verify-email.tsx` (temporary):

```tsx
import { render } from "@react-email/render";
import ServiceMessageEmail from "@/lib/email/templates/service-message";
import OrderReceiptBuyerEmail from "@/lib/email/templates/order-receipt-buyer";
import OrderNewSellerEmail from "@/lib/email/templates/order-new-seller";
import QuoteSentEmail from "@/lib/email/templates/quote-sent";
import QuoteResponseEmail from "@/lib/email/templates/quote-response";

async function main() {
  const results: [string, boolean][] = [];

  const serviceMsg = await render(
    ServiceMessageEmail({
      senderName: "Jane",
      messageBody: "Hello",
      conversationId: "c1",
      role: "buyer",
    }),
  );
  results.push(["service-message uses primary", serviceMsg.includes("#155dfc")]);

  const receipt = await render(
    OrderReceiptBuyerEmail({
      orderId: "order123456",
      businessName: "Acme",
      items: [{ title: "Widget", quantity: 1, unitPrice: "10.00", lineTotal: "10.00" }],
      total: "10.00",
    }),
  );
  results.push(["order-receipt-buyer uses success", receipt.includes("#00a63e")]);

  const newSeller = await render(
    OrderNewSellerEmail({
      orderId: "order123456",
      buyerName: "Jane",
      items: [{ title: "Widget", quantity: 1, unitPrice: "10.00", lineTotal: "10.00" }],
      total: "10.00",
    }),
  );
  results.push(["order-new-seller uses primary", newSeller.includes("#155dfc")]);

  const quoteSent = await render(
    QuoteSentEmail({
      conversationId: "c1",
      businessName: "Acme",
      total: "100.00",
      lineItems: [],
      milestones: [],
    }),
  );
  results.push(["quote-sent uses primary", quoteSent.includes("#155dfc")]);

  const quoteAccepted = await render(
    QuoteResponseEmail({
      action: "accepted",
      role: "buyer",
      conversationId: "c1",
      total: "100.00",
      lineItems: [],
      milestones: [],
    }),
  );
  results.push(["quote-response accepted uses success", quoteAccepted.includes("#00a63e")]);

  const quoteDeclined = await render(
    QuoteResponseEmail({
      action: "declined",
      role: "buyer",
      conversationId: "c1",
      total: "100.00",
      lineItems: [],
      milestones: [],
    }),
  );
  results.push(["quote-response declined uses warning", quoteDeclined.includes("#fc9a00")]);

  for (const [label, ok] of results) {
    console.log(ok ? "PASS" : "FAIL", "-", label);
    if (!ok) process.exitCode = 1;
  }
}
main();
```

Run: `node_modules/.bin/tsx scripts/_verify-email.tsx`
Expected output: six `PASS` lines, exit code 0.

- [ ] **Step 7: Delete the verification script**

```bash
rm scripts/_verify-email.tsx
```

- [ ] **Step 8: Commit**

```bash
git add lib/email/templates/service-message.tsx lib/email/templates/order-receipt-buyer.tsx lib/email/templates/order-new-seller.tsx lib/email/templates/quote-sent.tsx lib/email/templates/quote-response.tsx
git commit -m "Migrate order and quote email templates onto shared layout"
```

---

### Task 4: Migrate milestone templates (5 files)

**Files:**
- Modify: `lib/email/templates/milestone-delivery-started.tsx`
- Modify: `lib/email/templates/milestone-delivery-completed.tsx`
- Modify: `lib/email/templates/milestone-funds-released.tsx`
- Modify: `lib/email/templates/milestone-disputed.tsx`
- Modify: `lib/email/templates/milestone-cancelled.tsx`

**Interfaces:**
- Consumes: `EmailLayout`, theme exports from Task 1.
- All five keep existing default-export function names/prop signatures (consumed by `lib/email/send-email.ts` — no changes needed there).

- [ ] **Step 1: Rewrite `lib/email/templates/milestone-delivery-started.tsx`**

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

interface MilestoneDeliveryStartedEmailProps {
  role: "buyer" | "seller";
  conversationId: string;
  milestoneTitle: string;
  milestoneAmount: string;
  businessName: string;
}

export default function MilestoneDeliveryStartedEmail({
  role,
  conversationId,
  milestoneTitle,
  milestoneAmount,
  businessName,
}: MilestoneDeliveryStartedEmailProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const chatUrl =
    role === "seller"
      ? `${baseUrl}/dashboard/chats/${conversationId}`
      : `${baseUrl}/customer-dashboard/chats/${conversationId}`;

  const titleText =
    role === "seller" ? "You started delivery" : `${businessName} started delivery`;

  const bodyText =
    role === "seller"
      ? `You marked milestone "${milestoneTitle}" as in progress. The buyer has been notified and will confirm once the work is complete.`
      : `${businessName} has started work on milestone "${milestoneTitle}" (R ${milestoneAmount}). You'll receive a notification when they mark it as delivered.`;

  return (
    <EmailLayout preview={`${titleText} — ${milestoneTitle}`} accent="primary">
      <Text style={title}>{titleText}</Text>
      <Text style={paragraph}>{bodyText}</Text>
      <Section style={badge}>
        <Text style={badgeLabel}>Milestone</Text>
        <Text style={badgeTitle}>{milestoneTitle}</Text>
        <Text style={badgeAmount}>R {milestoneAmount}</Text>
      </Section>
      <Section style={buttonRow}>
        <Button style={buttonStyle("primary")} href={chatUrl}>
          Open conversation
        </Button>
      </Section>
    </EmailLayout>
  );
}

const badge = {
  backgroundColor: "#eff6ff",
  border: "1px solid #bfdbfe",
  borderRadius: "10px",
  padding: "16px 20px",
  margin: "24px 0",
};

const badgeLabel = {
  fontSize: "11px",
  fontWeight: "700",
  color: colors.primary,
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
  color: colors.foreground,
  margin: "0",
};
```

- [ ] **Step 2: Rewrite `lib/email/templates/milestone-delivery-completed.tsx`**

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

interface MilestoneDeliveryCompletedEmailProps {
  role: "buyer" | "seller";
  conversationId: string;
  milestoneTitle: string;
  milestoneAmount: string;
  businessName: string;
}

export default function MilestoneDeliveryCompletedEmail({
  role,
  conversationId,
  milestoneTitle,
  milestoneAmount,
  businessName,
}: MilestoneDeliveryCompletedEmailProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const chatUrl =
    role === "seller"
      ? `${baseUrl}/dashboard/chats/${conversationId}`
      : `${baseUrl}/customer-dashboard/chats/${conversationId}`;

  const titleText =
    role === "seller"
      ? "Delivery marked as complete"
      : `${businessName} marked delivery as complete`;

  const bodyText =
    role === "seller"
      ? `You marked milestone "${milestoneTitle}" as delivered. The buyer has been notified and has 24 hours to accept or open a dispute.`
      : `${businessName} has marked milestone "${milestoneTitle}" (R ${milestoneAmount}) as delivered. Please review and either accept the delivery to release funds, or open a dispute if something is wrong. You have 24 hours to respond.`;

  return (
    <EmailLayout preview={`${titleText} — ${milestoneTitle}`} accent="warning">
      <Text style={title}>{titleText}</Text>
      <Text style={paragraph}>{bodyText}</Text>
      <Section style={badge}>
        <Text style={badgeLabel}>Milestone</Text>
        <Text style={badgeTitle}>{milestoneTitle}</Text>
        <Text style={badgeAmount}>R {milestoneAmount}</Text>
      </Section>
      {role === "buyer" && (
        <Text style={notice}>
          ⏱ You have <strong>24 hours</strong> to accept or dispute. If no
          action is taken, delivery is automatically accepted and funds are
          released.
        </Text>
      )}
      <Section style={buttonRow}>
        <Button style={buttonStyle("warning")} href={chatUrl}>
          {role === "buyer" ? "Review delivery" : "Open conversation"}
        </Button>
      </Section>
    </EmailLayout>
  );
}

const badge = {
  backgroundColor: "#fff7ed",
  border: "1px solid #fed7aa",
  borderRadius: "10px",
  padding: "16px 20px",
  margin: "24px 0",
};

const badgeLabel = {
  fontSize: "11px",
  fontWeight: "700",
  color: colors.warning,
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
  color: colors.foreground,
  margin: "0",
};

const notice = {
  fontSize: "14px",
  lineHeight: "22px",
  color: "#92400e",
  backgroundColor: "#fffbeb",
  border: "1px solid #fde68a",
  borderRadius: "8px",
  padding: "12px 16px",
  margin: "16px 0",
};
```

- [ ] **Step 3: Rewrite `lib/email/templates/milestone-funds-released.tsx`**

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

interface MilestoneFundsReleasedEmailProps {
  role: "buyer" | "seller";
  conversationId: string;
  milestoneTitle: string;
  milestoneAmount: string;
  businessName: string;
  hasNextMilestone?: boolean;
  nextMilestoneTitle?: string;
}

export default function MilestoneFundsReleasedEmail({
  role,
  conversationId,
  milestoneTitle,
  milestoneAmount,
  businessName,
  hasNextMilestone,
  nextMilestoneTitle,
}: MilestoneFundsReleasedEmailProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const chatUrl =
    role === "seller"
      ? `${baseUrl}/dashboard/chats/${conversationId}`
      : `${baseUrl}/customer-dashboard/chats/${conversationId}`;

  const titleText = role === "seller" ? "Funds released to you" : "Delivery accepted";

  const bodyText =
    role === "seller"
      ? `The buyer accepted delivery for milestone "${milestoneTitle}". R ${milestoneAmount} has been released from escrow and will be processed by TradeSafe within 1–3 business days.`
      : `You accepted the delivery from ${businessName} for milestone "${milestoneTitle}" (R ${milestoneAmount}). Funds have been released to the seller.`;

  return (
    <EmailLayout preview={`${titleText} — ${milestoneTitle}`} accent="success">
      <Text style={title}>{titleText}</Text>
      <Text style={paragraph}>{bodyText}</Text>
      <Section style={badge}>
        <Text style={badgeLabel}>Milestone completed</Text>
        <Text style={badgeTitle}>{milestoneTitle}</Text>
        <Text style={badgeAmount}>R {milestoneAmount} released</Text>
      </Section>
      {hasNextMilestone && nextMilestoneTitle && (
        <Text style={nextNotice}>
          <strong>Next up:</strong> &quot;{nextMilestoneTitle}&quot; is ready
          to begin.{" "}
          {role === "buyer"
            ? "Initiate payment from your dashboard to get started."
            : "Wait for the buyer to initiate the next payment."}
        </Text>
      )}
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

const nextNotice = {
  fontSize: "15px",
  lineHeight: "24px",
  color: colors.foreground,
  backgroundColor: "#eff6ff",
  border: "1px solid #bfdbfe",
  borderRadius: "8px",
  padding: "12px 16px",
  margin: "16px 0",
};
```

- [ ] **Step 4: Rewrite `lib/email/templates/milestone-disputed.tsx`**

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

interface MilestoneDisputedEmailProps {
  role: "buyer" | "seller";
  conversationId: string;
  milestoneTitle: string;
  milestoneAmount: string;
  businessName: string;
  disputeMessage?: string;
}

export default function MilestoneDisputedEmail({
  role,
  conversationId,
  milestoneTitle,
  milestoneAmount,
  businessName,
  disputeMessage,
}: MilestoneDisputedEmailProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const chatUrl =
    role === "seller"
      ? `${baseUrl}/dashboard/chats/${conversationId}`
      : `${baseUrl}/customer-dashboard/chats/${conversationId}`;

  const titleText =
    role === "seller" ? "A dispute has been opened" : "Your dispute has been submitted";

  const bodyText =
    role === "seller"
      ? `A dispute has been opened on milestone "${milestoneTitle}" (R ${milestoneAmount}). You have 24 hours to respond in the conversation. Escrow funds remain locked until resolved.`
      : `Your dispute on milestone "${milestoneTitle}" (R ${milestoneAmount}) from ${businessName} has been submitted. Escrow funds are locked until the dispute is resolved.`;

  return (
    <EmailLayout preview={`${titleText} — ${milestoneTitle}`} accent="destructive">
      <Text style={title}>{titleText}</Text>
      <Text style={paragraph}>{bodyText}</Text>
      {disputeMessage && (
        <Section style={quoteBlock}>
          <Text style={quoteLabel}>Dispute reason</Text>
          <Text style={quoteText}>{disputeMessage}</Text>
        </Section>
      )}
      <Section style={badge}>
        <Text style={badgeLabel}>Disputed milestone</Text>
        <Text style={badgeTitle}>{milestoneTitle}</Text>
        <Text style={badgeAmount}>R {milestoneAmount}</Text>
      </Section>
      {role === "seller" && (
        <Text style={notice}>
          Respond within <strong>24 hours</strong>. After 3 unresolved
          disputes, the case is automatically escalated to Survex arbitration.
        </Text>
      )}
      <Section style={buttonRow}>
        <Button style={buttonStyle("destructive")} href={chatUrl}>
          {role === "seller" ? "Respond to dispute" : "Open conversation"}
        </Button>
      </Section>
    </EmailLayout>
  );
}

const quoteBlock = {
  margin: "16px 0",
  padding: "14px 18px",
  backgroundColor: "#fef2f2",
  borderLeft: `3px solid ${colors.destructive}`,
  borderRadius: "4px",
};

const quoteLabel = {
  fontSize: "11px",
  fontWeight: "700",
  color: "#991b1b",
  textTransform: "uppercase" as const,
  letterSpacing: "0.08em",
  margin: "0 0 6px",
};

const quoteText = {
  fontSize: "15px",
  lineHeight: "24px",
  color: colors.foreground,
  fontStyle: "italic" as const,
  margin: "0",
};

const badge = {
  backgroundColor: "#fef2f2",
  border: "1px solid #fecaca",
  borderRadius: "10px",
  padding: "16px 20px",
  margin: "24px 0",
};

const badgeLabel = {
  fontSize: "11px",
  fontWeight: "700",
  color: colors.destructive,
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
  color: colors.foreground,
  margin: "0",
};

const notice = {
  fontSize: "14px",
  lineHeight: "22px",
  color: "#92400e",
  backgroundColor: "#fffbeb",
  border: "1px solid #fde68a",
  borderRadius: "8px",
  padding: "12px 16px",
  margin: "16px 0",
};
```

- [ ] **Step 5: Rewrite `lib/email/templates/milestone-cancelled.tsx`**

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

interface MilestoneCancelledEmailProps {
  role: "buyer" | "seller";
  conversationId: string;
  milestoneTitle: string;
  milestoneAmount: string;
  businessName: string;
}

export default function MilestoneCancelledEmail({
  role,
  conversationId,
  milestoneTitle,
  milestoneAmount,
  businessName,
}: MilestoneCancelledEmailProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const chatUrl =
    role === "seller"
      ? `${baseUrl}/dashboard/chats/${conversationId}`
      : `${baseUrl}/customer-dashboard/chats/${conversationId}`;

  const titleText =
    role === "seller" ? "Milestone cancelled" : `Milestone cancelled by ${businessName}`;

  const bodyText =
    role === "seller"
      ? `Milestone "${milestoneTitle}" (R ${milestoneAmount}) has been cancelled. If funds were held in escrow, a refund will be processed by TradeSafe.`
      : `Milestone "${milestoneTitle}" (R ${milestoneAmount}) from ${businessName} has been cancelled. If funds were held in escrow, a refund will be processed by TradeSafe within 3–7 business days.`;

  return (
    <EmailLayout preview={`${titleText} — ${milestoneTitle}`} accent="warning">
      <Text style={title}>{titleText}</Text>
      <Text style={paragraph}>{bodyText}</Text>
      <Section style={badge}>
        <Text style={badgeLabel}>Cancelled milestone</Text>
        <Text style={badgeTitle}>{milestoneTitle}</Text>
        <Text style={badgeAmount}>R {milestoneAmount}</Text>
      </Section>
      <Section style={buttonRow}>
        <Button style={buttonStyle("warning")} href={chatUrl}>
          Open conversation
        </Button>
      </Section>
    </EmailLayout>
  );
}

const badge = {
  backgroundColor: "#fff7ed",
  border: "1px solid #fed7aa",
  borderRadius: "10px",
  padding: "16px 20px",
  margin: "24px 0",
};

const badgeLabel = {
  fontSize: "11px",
  fontWeight: "700",
  color: colors.warning,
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
  color: colors.foreground,
  margin: "0",
};
```

- [ ] **Step 6: Write and run a verification script**

Create `scripts/_verify-email.tsx` (temporary):

```tsx
import { render } from "@react-email/render";
import MilestoneDeliveryStartedEmail from "@/lib/email/templates/milestone-delivery-started";
import MilestoneDeliveryCompletedEmail from "@/lib/email/templates/milestone-delivery-completed";
import MilestoneFundsReleasedEmail from "@/lib/email/templates/milestone-funds-released";
import MilestoneDisputedEmail from "@/lib/email/templates/milestone-disputed";
import MilestoneCancelledEmail from "@/lib/email/templates/milestone-cancelled";

async function main() {
  const baseProps = {
    role: "buyer" as const,
    conversationId: "c1",
    milestoneTitle: "Design phase",
    milestoneAmount: "500.00",
    businessName: "Acme",
  };

  const started = await render(MilestoneDeliveryStartedEmail(baseProps));
  const completed = await render(MilestoneDeliveryCompletedEmail(baseProps));
  const released = await render(MilestoneFundsReleasedEmail(baseProps));
  const disputed = await render(MilestoneDisputedEmail(baseProps));
  const cancelled = await render(MilestoneCancelledEmail(baseProps));

  const checks: [string, boolean][] = [
    ["delivery-started uses primary", started.includes("#155dfc")],
    ["delivery-completed uses warning", completed.includes("#fc9a00")],
    ["funds-released uses success", released.includes("#00a63e")],
    ["disputed uses destructive", disputed.includes("#e7000b")],
    ["cancelled uses warning", cancelled.includes("#fc9a00")],
    ["no old teal remains", ![started, completed, released, disputed, cancelled].some((h) => h.includes("#0f766e"))],
  ];

  for (const [label, ok] of checks) {
    console.log(ok ? "PASS" : "FAIL", "-", label);
    if (!ok) process.exitCode = 1;
  }
}
main();
```

Run: `node_modules/.bin/tsx scripts/_verify-email.tsx`
Expected output: six `PASS` lines, exit code 0.

- [ ] **Step 7: Delete the verification script**

```bash
rm scripts/_verify-email.tsx
```

- [ ] **Step 8: Commit**

```bash
git add lib/email/templates/milestone-delivery-started.tsx lib/email/templates/milestone-delivery-completed.tsx lib/email/templates/milestone-funds-released.tsx lib/email/templates/milestone-disputed.tsx lib/email/templates/milestone-cancelled.tsx
git commit -m "Migrate milestone email templates onto shared layout"
```

---

### Task 5: Migrate escrow components and fix the cancel-request accent bug (4 files)

**Files:**
- Modify: `components/emails/escrow-dispute.tsx`
- Modify: `components/emails/escrow-cancel-request.tsx`
- Modify: `components/emails/escrow-cancel-decision.tsx`
- Modify: `components/emails/escrow-delivery-confirmation.tsx`

**Interfaces:**
- Consumes: `EmailLayout`, theme exports from Task 1.
- All four keep their existing named + default exports and prop signatures (consumed by `app/api/emails/escrow/*/route.ts` — no changes needed there).

- [ ] **Step 1: Rewrite `components/emails/escrow-dispute.tsx`**

```tsx
import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, paragraph, title } from "@/lib/email/theme";

interface EscrowDisputeEmailProps {
  transactionId: string;
}

export const EscrowDisputeEmail = ({ transactionId }: EscrowDisputeEmailProps) => {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

  return (
    <EmailLayout
      preview="A dispute was opened on your escrow transaction"
      eyebrowLabel="Survex Escrow"
      accent="destructive"
    >
      <Text style={title}>A dispute is now active</Text>
      <Text style={paragraph}>
        Transaction <strong>{transactionId}</strong> has been disputed by the
        buyer. The platform conversation is now the source of truth for the
        next step.
      </Text>
      <Section style={buttonRow}>
        <Button style={buttonStyle("destructive")} href={`${baseUrl}/dashboard`}>
          Open dashboard
        </Button>
      </Section>
      <Text style={paragraph}>
        Please review the chat thread and respond there. TradeSafe funds
        remain locked until the transaction is resolved.
      </Text>
    </EmailLayout>
  );
};

EscrowDisputeEmail.PreviewProps = {
  transactionId: "escrow_txn_123",
} as EscrowDisputeEmailProps;

export default EscrowDisputeEmail;
```

- [ ] **Step 2: Rewrite `components/emails/escrow-cancel-request.tsx` (fixes the accent bug)**

```tsx
import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, paragraph, title } from "@/lib/email/theme";

interface EscrowCancelRequestEmailProps {
  transactionId: string;
}

export const EscrowCancelRequestEmail = ({
  transactionId,
}: EscrowCancelRequestEmailProps) => {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

  return (
    <EmailLayout
      preview="Buyer requested cancellation on your escrow transaction"
      eyebrowLabel="Survex Escrow"
      accent="warning"
    >
      <Text style={title}>Cancellation requested</Text>
      <Text style={paragraph}>
        The buyer requested cancellation for transaction{" "}
        <strong>{transactionId}</strong>.
      </Text>
      <Text style={paragraph}>
        You can accept the cancellation to refund the buyer, or reject it to
        keep the dispute active in the platform.
      </Text>
      <Section style={buttonRow}>
        <Button style={buttonStyle("warning")} href={`${baseUrl}/dashboard`}>
          Review request
        </Button>
      </Section>
    </EmailLayout>
  );
};

EscrowCancelRequestEmail.PreviewProps = {
  transactionId: "escrow_txn_123",
} as EscrowCancelRequestEmailProps;

export default EscrowCancelRequestEmail;
```

- [ ] **Step 3: Rewrite `components/emails/escrow-cancel-decision.tsx` (accent now conditional on `accepted`)**

```tsx
import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, paragraph, title } from "@/lib/email/theme";

interface EscrowCancelDecisionEmailProps {
  transactionId: string;
  accepted: boolean;
}

export const EscrowCancelDecisionEmail = ({
  transactionId,
  accepted,
}: EscrowCancelDecisionEmailProps) => {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const accent = accepted ? "success" : "warning";

  return (
    <EmailLayout
      preview={
        accepted
          ? "Your escrow cancellation was approved"
          : "Your escrow cancellation was rejected"
      }
      eyebrowLabel="Survex Escrow"
      accent={accent}
    >
      <Text style={title}>
        {accepted ? "Cancellation approved" : "Cancellation rejected"}
      </Text>
      <Text style={paragraph}>
        Transaction <strong>{transactionId}</strong> was{" "}
        {accepted ? "cancelled and refunded" : "kept active"}.
      </Text>
      <Text style={paragraph}>
        {accepted
          ? "The seller accepted your cancellation request, so the escrow flow has been closed on-platform."
          : "The seller rejected your cancellation request, so the dispute remains active in the platform chat."}
      </Text>
      <Section style={buttonRow}>
        <Button style={buttonStyle(accent)} href={`${baseUrl}/dashboard`}>
          Open dashboard
        </Button>
      </Section>
    </EmailLayout>
  );
};

EscrowCancelDecisionEmail.PreviewProps = {
  transactionId: "escrow_txn_123",
  accepted: true,
} as EscrowCancelDecisionEmailProps;

export default EscrowCancelDecisionEmail;
```

- [ ] **Step 4: Rewrite `components/emails/escrow-delivery-confirmation.tsx`**

```tsx
import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, paragraph, title } from "@/lib/email/theme";

interface EscrowDeliveryConfirmationEmailProps {
  transactionId: string;
}

export const EscrowDeliveryConfirmationEmail = ({
  transactionId,
}: EscrowDeliveryConfirmationEmailProps) => {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

  return (
    <EmailLayout
      preview="Your escrow order is ready for review"
      eyebrowLabel="Survex Escrow"
      accent="warning"
    >
      <Text style={title}>Delivery marked as complete</Text>
      <Text style={paragraph}>
        The seller marked transaction <strong>{transactionId}</strong> as
        delivered. Please review the order and confirm delivery if the work
        is correct.
      </Text>
      <Section style={buttonRow}>
        <Button
          style={buttonStyle("warning")}
          href={`${baseUrl}/customer-dashboard`}
        >
          Review transaction
        </Button>
      </Section>
      <Text style={paragraph}>
        If something is wrong, you can open a dispute directly in the
        platform chat so the transaction stays tracked in one place.
      </Text>
    </EmailLayout>
  );
};

EscrowDeliveryConfirmationEmail.PreviewProps = {
  transactionId: "escrow_txn_123",
} as EscrowDeliveryConfirmationEmailProps;

export default EscrowDeliveryConfirmationEmail;
```

- [ ] **Step 5: Write and run a verification script**

Create `scripts/_verify-email.tsx` (temporary):

```tsx
import { render } from "@react-email/render";
import EscrowDisputeEmail from "@/components/emails/escrow-dispute";
import EscrowCancelRequestEmail from "@/components/emails/escrow-cancel-request";
import EscrowCancelDecisionEmail from "@/components/emails/escrow-cancel-decision";
import EscrowDeliveryConfirmationEmail from "@/components/emails/escrow-delivery-confirmation";

async function main() {
  const dispute = await render(EscrowDisputeEmail({ transactionId: "t1" }));
  const cancelRequest = await render(EscrowCancelRequestEmail({ transactionId: "t1" }));
  const cancelAccepted = await render(
    EscrowCancelDecisionEmail({ transactionId: "t1", accepted: true }),
  );
  const cancelRejected = await render(
    EscrowCancelDecisionEmail({ transactionId: "t1", accepted: false }),
  );
  const delivery = await render(EscrowDeliveryConfirmationEmail({ transactionId: "t1" }));

  const checks: [string, boolean][] = [
    ["dispute uses destructive", dispute.includes("#e7000b")],
    ["cancel-request uses warning eyebrow AND button (bug fixed)", cancelRequest.includes("#fc9a00") && !cancelRequest.includes("#1d4ed8")],
    ["cancel-decision accepted uses success", cancelAccepted.includes("#00a63e")],
    ["cancel-decision rejected uses warning", cancelRejected.includes("#fc9a00")],
    ["delivery-confirmation uses warning", delivery.includes("#fc9a00")],
    ["all say Survex Escrow", [dispute, cancelRequest, cancelAccepted, delivery].every((h) => h.includes("Survex Escrow"))],
  ];

  for (const [label, ok] of checks) {
    console.log(ok ? "PASS" : "FAIL", "-", label);
    if (!ok) process.exitCode = 1;
  }
}
main();
```

Run: `node_modules/.bin/tsx scripts/_verify-email.tsx`
Expected output: six `PASS` lines, exit code 0.

- [ ] **Step 6: Delete the verification script**

```bash
rm scripts/_verify-email.tsx
```

- [ ] **Step 7: Commit**

```bash
git add components/emails/escrow-dispute.tsx components/emails/escrow-cancel-request.tsx components/emails/escrow-cancel-decision.tsx components/emails/escrow-delivery-confirmation.tsx
git commit -m "Migrate escrow email components onto shared layout, fix cancel-request accent bug"
```

---

### Task 6: Style the in-transit escrow email (new component)

**Files:**
- Create: `components/emails/escrow-in-transit.tsx`
- Modify: `app/api/emails/escrow/in-transit/route.ts`

**Interfaces:**
- Consumes: `EmailLayout`, theme exports from Task 1.
- Produces: `EscrowInTransitEmail(props: { transactionId: string })` (default export) — consumed by `app/api/emails/escrow/in-transit/route.ts` only.

- [ ] **Step 1: Create `components/emails/escrow-in-transit.tsx`**

```tsx
import * as React from "react";
import { Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { paragraph, title } from "@/lib/email/theme";

interface EscrowInTransitEmailProps {
  transactionId: string;
}

export const EscrowInTransitEmail = ({
  transactionId,
}: EscrowInTransitEmailProps) => {
  return (
    <EmailLayout
      preview="Your order is on its way"
      eyebrowLabel="Survex"
      accent="primary"
    >
      <Text style={title}>Your order is on its way</Text>
      <Text style={paragraph}>
        Good news — the seller has dispatched your order.
      </Text>
      <Text style={paragraph}>
        You will be notified once the seller confirms delivery. At that point
        you will have 24 hours to accept or dispute.
      </Text>
      <Text style={paragraph}>
        Order reference: <strong>{transactionId}</strong>
      </Text>
      <Text style={paragraph}>
        Visit your dashboard to track the order and see any courier details
        the seller provided.
      </Text>
    </EmailLayout>
  );
};

EscrowInTransitEmail.PreviewProps = {
  transactionId: "escrow_txn_123",
} as EscrowInTransitEmailProps;

export default EscrowInTransitEmail;
```

- [ ] **Step 2: Rewrite `app/api/emails/escrow/in-transit/route.ts` to use it**

```ts
import { Resend } from "resend";
import { render } from "@react-email/render";
import EscrowInTransitEmail from "@/components/emails/escrow-in-transit";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

export async function POST(request: Request) {
  try {
    const { email, transactionId } = await request.json();

    if (!resend) {
      return Response.json({ success: true, skipped: true });
    }

    const html = await render(EscrowInTransitEmail({ transactionId }));
    const data = await resend.emails.send({
      from: "Survex <admin@survex.co.za>",
      to: email,
      subject: "Your order is on its way",
      html,
    });

    return Response.json({ success: true, data });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Unknown error occurred",
      },
      { status: 500 },
    );
  }
}
```

- [ ] **Step 3: Write and run a verification script**

Create `scripts/_verify-email.tsx` (temporary):

```tsx
import { render } from "@react-email/render";
import EscrowInTransitEmail from "@/components/emails/escrow-in-transit";

async function main() {
  const html = await render(EscrowInTransitEmail({ transactionId: "t1" }));
  const checks: [string, boolean][] = [
    ["has primary accent", html.includes("#155dfc")],
    ["has card border", html.includes("#e4e6ea")],
    ["has transaction id", html.includes("t1")],
    ["has footer copy", html.includes("If you did not expect this message")],
  ];
  for (const [label, ok] of checks) {
    console.log(ok ? "PASS" : "FAIL", "-", label);
    if (!ok) process.exitCode = 1;
  }
}
main();
```

Run: `node_modules/.bin/tsx scripts/_verify-email.tsx`
Expected output: four `PASS` lines, exit code 0.

- [ ] **Step 4: Delete the verification script**

```bash
rm scripts/_verify-email.tsx
```

- [ ] **Step 5: Commit**

```bash
git add components/emails/escrow-in-transit.tsx app/api/emails/escrow/in-transit/route.ts
git commit -m "Style the previously-unstyled escrow in-transit email"
```

---

### Task 7: Convert order-notifications.ts to a shared generic template

**Files:**
- Create: `lib/email/templates/order-update.tsx`
- Create (rename via `git mv`): `src/lib/order-notifications.ts` → `src/lib/order-notifications.tsx`

**Interfaces:**
- Produces: `OrderUpdateEmail(props: { title: string; paragraphs: React.ReactNode[]; ctaLabel: string; ctaHref: string; accent: EmailAccent })` (default export) from `lib/email/templates/order-update.tsx`. `paragraphs` is `React.ReactNode[]`, not `string[]` — two of the ten call sites below interpolate genuinely user-controlled text (a buyer's free-text dispute reason, a chat message body), so paragraphs must be built as JSX (which auto-escapes text nodes) rather than raw HTML strings. The original raw-HTML version of this file interpolated that same user text into an HTML template literal unescaped — this is the fix for that, not a preservation of it.
- `src/lib/order-notifications.tsx` keeps every existing exported function name and signature unchanged: `notifyPaymentConfirmed`, `notifyOrderDispatched`, `notifyDeliveryPendingConfirmation`, `notifyDeliveryAccepted`, `notifyDisputeRaised`, `notifyDisputeAcknowledged`, `notifyRefundIssued`, `notifyArbitrationStarted`, `notifyOrderCancelled`, `notifyNewMessage` — no call site in `actions/*.ts` changes (imports reference `@/src/lib/order-notifications` with no file extension, so the rename doesn't affect them).

- [ ] **Step 1: Create `lib/email/templates/order-update.tsx`**

```tsx
import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, paragraph, title, type EmailAccent } from "@/lib/email/theme";

interface OrderUpdateEmailProps {
  title: string;
  paragraphs: React.ReactNode[];
  ctaLabel: string;
  ctaHref: string;
  accent: EmailAccent;
}

export default function OrderUpdateEmail({
  title: heading,
  paragraphs,
  ctaLabel,
  ctaHref,
  accent,
}: OrderUpdateEmailProps) {
  return (
    <EmailLayout preview={heading} accent={accent}>
      <Text style={title}>{heading}</Text>
      {paragraphs.map((p, i) => (
        <Text key={i} style={paragraph}>
          {p}
        </Text>
      ))}
      <Section style={buttonRow}>
        <Button style={buttonStyle(accent)} href={ctaHref}>
          {ctaLabel}
        </Button>
      </Section>
    </EmailLayout>
  );
}
```

- [ ] **Step 2: Rename the file so it can hold JSX**

```bash
git mv src/lib/order-notifications.ts src/lib/order-notifications.tsx
```

- [ ] **Step 3: Rewrite `src/lib/order-notifications.tsx`**

```tsx
/**
 * Fire-and-forget email notifications for every product order lifecycle event.
 * All functions swallow errors so email failures never block user actions.
 */

import * as React from "react";
import { render } from "@react-email/render";
import { Resend } from "resend";
import { db } from "@/src/db";
import { businesses, orders, profiles } from "@/src/db/schema";
import { eq } from "drizzle-orm";
import OrderUpdateEmail from "@/lib/email/templates/order-update";
import { FROM } from "@/lib/email/resend";
import type { EmailAccent } from "@/lib/email/theme";

function resendClient() {
  return process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
}

const BASE = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

// ── Helpers ──────────────────────────────────────────────────────────────────

async function getEmail(profileId: string): Promise<string | null> {
  const p = await db.query.profiles.findFirst({
    where: eq(profiles.id, profileId),
    columns: { email: true },
  });
  return p?.email ?? null;
}

async function getOrderParties(orderId: string) {
  const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!order?.profile_id || !order?.business_id) return null;

  const business = await db.query.businesses.findFirst({
    where: eq(businesses.id, order.business_id),
    columns: { profiles_id: true, name: true },
  });
  if (!business?.profiles_id) return null;

  const [buyerEmail, sellerEmail] = await Promise.all([
    getEmail(order.profile_id),
    getEmail(business.profiles_id),
  ]);

  return { orderId, buyerEmail, sellerEmail, businessName: business.name };
}

async function send(
  to: string,
  subject: string,
  props: {
    title: string;
    paragraphs: React.ReactNode[];
    ctaLabel: string;
    ctaHref: string;
    accent: EmailAccent;
  },
) {
  const r = resendClient();
  if (!r) return;
  try {
    const html = await render(OrderUpdateEmail(props));
    await r.emails.send({ from: FROM, to, subject, html });
  } catch (err) {
    console.error("[order-notifications] email send failed:", err);
  }
}

function orderLink(role: "buyer" | "seller", orderId: string) {
  if (role === "buyer") return `${BASE}/customer-dashboard/orders/${orderId}`;
  return `${BASE}/dashboard/orders/${orderId}`;
}

function ref(orderId: string) {
  return `Order ref: ${orderId.slice(0, 8)}`;
}

// ── Notification functions ────────────────────────────────────────────────────

/** Called when TradeSafe confirms payment — buyer receives funds-secured confirmation */
export async function notifyPaymentConfirmed(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.buyerEmail) return;
    await send(parties.buyerEmail, "Your payment is secured — order confirmed", {
      title: "Your payment is secured in escrow",
      paragraphs: [
        <>
          Your funds for order <strong>{parties.orderId.slice(0, 8)}</strong>{" "}
          from <strong>{parties.businessName}</strong> are now held securely
          in TradeSafe escrow.
        </>,
        "The seller has been notified and will dispatch your order. You will receive a notification when it's on its way.",
        ref(parties.orderId),
      ],
      ctaLabel: "Track your order",
      ctaHref: orderLink("buyer", parties.orderId),
      accent: "success",
    });
  } catch (err) {
    console.error("[order-notifications] notifyPaymentConfirmed:", err);
  }
}

/** Called when seller dispatches the order */
export async function notifyOrderDispatched(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.buyerEmail) return;
    await send(
      parties.buyerEmail,
      `Your order from ${parties.businessName} has been dispatched`,
      {
        title: "Your order is on its way",
        paragraphs: [
          <>
            Good news — <strong>{parties.businessName}</strong> has dispatched
            your order.
          </>,
          "You will be notified once the seller marks the order as delivered. At that point you will have 24 hours to accept or open a dispute.",
          ref(parties.orderId),
        ],
        ctaLabel: "View order details",
        ctaHref: orderLink("buyer", parties.orderId),
        accent: "primary",
      },
    );
  } catch (err) {
    console.error("[order-notifications] notifyOrderDispatched:", err);
  }
}

/** Called when seller marks delivery as confirmed — buyer must accept or dispute */
export async function notifyDeliveryPendingConfirmation(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.buyerEmail) return;
    await send(parties.buyerEmail, "Action required: confirm or dispute your delivery", {
      title: "Your delivery needs your confirmation",
      paragraphs: [
        <>
          The seller (<strong>{parties.businessName}</strong>) has marked
          your order as delivered.
        </>,
        <>
          Please review the delivery and either <strong>accept it</strong>{" "}
          (which releases payment to the seller) or{" "}
          <strong>open a dispute</strong> if there is a problem. You have{" "}
          <strong>24 hours</strong> to respond.
        </>,
        ref(parties.orderId),
      ],
      ctaLabel: "Review delivery",
      ctaHref: orderLink("buyer", parties.orderId),
      accent: "warning",
    });
  } catch (err) {
    console.error("[order-notifications] notifyDeliveryPendingConfirmation:", err);
  }
}

/** Called when buyer accepts delivery — seller gets notified funds are being released */
export async function notifyDeliveryAccepted(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.sellerEmail) return;
    await send(parties.sellerEmail, "Delivery accepted — funds releasing to you", {
      title: "Buyer accepted delivery — funds are being released",
      paragraphs: [
        "Great news! The buyer has confirmed receipt of their order. The escrow funds are now being released to you.",
        "Payments are typically processed within 1–3 business days by TradeSafe.",
        ref(parties.orderId),
      ],
      ctaLabel: "View order",
      ctaHref: orderLink("seller", parties.orderId),
      accent: "success",
    });
  } catch (err) {
    console.error("[order-notifications] notifyDeliveryAccepted:", err);
  }
}

/** Called when buyer raises a dispute */
export async function notifyDisputeRaised(orderId: string, disputeMessage?: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.sellerEmail) return;
    const paragraphs: React.ReactNode[] = [
      <>
        The buyer has raised a dispute on order{" "}
        <strong>{parties.orderId.slice(0, 8)}</strong>.
      </>,
    ];
    if (disputeMessage) {
      paragraphs.push(<em>Buyer&apos;s message: &quot;{disputeMessage}&quot;</em>);
    }
    paragraphs.push(
      <>
        You have <strong>24 hours</strong> to respond. You can choose to
        resolve and resend, or escalate to arbitration. Open the order to
        take action.
      </>,
      ref(parties.orderId),
    );
    await send(parties.sellerEmail, "Dispute opened — action required within 24 hours", {
      title: "A dispute has been opened on your order",
      paragraphs,
      ctaLabel: "Respond to dispute",
      ctaHref: orderLink("seller", parties.orderId),
      accent: "destructive",
    });
  } catch (err) {
    console.error("[order-notifications] notifyDisputeRaised:", err);
  }
}

/** Called when seller acknowledges a dispute and agrees to re-dispatch */
export async function notifyDisputeAcknowledged(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.buyerEmail) return;
    await send(parties.buyerEmail, `${parties.businessName} has responded to your dispute`, {
      title: "The seller has responded to your dispute",
      paragraphs: [
        <>
          <strong>{parties.businessName}</strong> has acknowledged your
          dispute and committed to resolving it.
        </>,
        "They will resend or replace your order. You will receive a new dispatch notification once it is on its way.",
        ref(parties.orderId),
      ],
      ctaLabel: "View order",
      ctaHref: orderLink("buyer", parties.orderId),
      accent: "primary",
    });
  } catch (err) {
    console.error("[order-notifications] notifyDisputeAcknowledged:", err);
  }
}

/** Called when seller voluntarily refunds the buyer after a dispute */
export async function notifyRefundIssued(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties?.buyerEmail) return;
    await send(parties.buyerEmail, "Refund issued for your order", {
      title: "Your refund has been issued",
      paragraphs: [
        <>
          <strong>{parties.businessName}</strong> has issued a full refund
          for your order.
        </>,
        "The funds will be returned to your original payment method by TradeSafe. This typically takes 3–7 business days depending on your bank.",
        ref(parties.orderId),
      ],
      ctaLabel: "View order",
      ctaHref: orderLink("buyer", parties.orderId),
      accent: "success",
    });
  } catch (err) {
    console.error("[order-notifications] notifyRefundIssued:", err);
  }
}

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

/** Called when an order is cancelled — both parties are notified */
export async function notifyOrderCancelled(orderId: string) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties) return;

    await Promise.all([
      parties.buyerEmail
        ? send(parties.buyerEmail, "Your order has been cancelled", {
            title: "Your order has been cancelled",
            paragraphs: [
              <>
                Your order from <strong>{parties.businessName}</strong> has
                been cancelled.
              </>,
              "If funds were secured in escrow, a refund will be processed by TradeSafe and returned to your original payment method.",
              ref(parties.orderId),
            ],
            ctaLabel: "View order history",
            ctaHref: `${BASE}/customer-dashboard/orders`,
            accent: "warning",
          })
        : null,
      parties.sellerEmail
        ? send(parties.sellerEmail, "Order cancelled", {
            title: "An order has been cancelled",
            paragraphs: [
              <>
                Order <strong>{parties.orderId.slice(0, 8)}</strong> has been
                cancelled and the buyer will be refunded.
              </>,
              ref(parties.orderId),
            ],
            ctaLabel: "View orders",
            ctaHref: `${BASE}/dashboard/orders`,
            accent: "warning",
          })
        : null,
    ]);
  } catch (err) {
    console.error("[order-notifications] notifyOrderCancelled:", err);
  }
}

/** Called when a chat message is sent — notifies the other party */
export async function notifyNewMessage(
  orderId: string,
  senderProfileId: string,
  messagePreview: string,
) {
  try {
    const parties = await getOrderParties(orderId);
    if (!parties) return;

    const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
    if (!order) return;

    const isBuyer = order.profile_id === senderProfileId;
    const recipientEmail = isBuyer ? parties.sellerEmail : parties.buyerEmail;
    if (!recipientEmail) return;

    const senderLabel = isBuyer ? "The buyer" : parties.businessName;
    const recipientRole = isBuyer ? "seller" : "buyer";
    const truncated =
      messagePreview.length > 300
        ? `${messagePreview.slice(0, 300)}…`
        : messagePreview;

    await send(recipientEmail, `New message on order ${parties.orderId.slice(0, 8)}`, {
      title: "New message on your order",
      paragraphs: [
        <>
          <strong>{senderLabel}</strong> sent a message on order{" "}
          <strong>{parties.orderId.slice(0, 8)}</strong>: <em>&quot;{truncated}&quot;</em>
        </>,
        "Reply through the order chat in your dashboard.",
        ref(parties.orderId),
      ],
      ctaLabel: "Open order chat",
      ctaHref: orderLink(recipientRole, parties.orderId),
      accent: "primary",
    });
  } catch (err) {
    console.error("[order-notifications] notifyNewMessage:", err);
  }
}
```

- [ ] **Step 4: Write and run a verification script**

Create `scripts/_verify-email.tsx` (temporary):

```tsx
import { render } from "@react-email/render";
import OrderUpdateEmail from "@/lib/email/templates/order-update";

async function main() {
  const html = await render(
    OrderUpdateEmail({
      title: "Test title",
      paragraphs: [
        <>
          First <strong>paragraph</strong>.
        </>,
        "Order ref: abc12345",
      ],
      ctaLabel: "View order",
      ctaHref: "https://survex.co.za/dashboard/orders/abc",
      accent: "success",
    }),
  );
  const checks: [string, boolean][] = [
    ["has success accent", html.includes("#00a63e")],
    ["renders bold markup from JSX", html.includes("<strong>paragraph</strong>")],
    ["has CTA href", html.includes("https://survex.co.za/dashboard/orders/abc")],
    ["has footer copy", html.includes("If you did not expect this message")],
  ];

  // Simulate a malicious dispute message flowing through a plain-string
  // paragraph (as notifyDisputeRaised does) and confirm it comes out
  // HTML-escaped, not as a live tag.
  const maliciousMessage = 'Buyer said: "<img src=x onerror=alert(1)>"';
  const injectedHtml = await render(
    OrderUpdateEmail({
      title: "Dispute test",
      paragraphs: [maliciousMessage],
      ctaLabel: "Respond",
      ctaHref: "https://survex.co.za/dashboard/orders/abc",
      accent: "destructive",
    }),
  );
  checks.push([
    "escapes untrusted text instead of rendering a live <img> tag",
    !injectedHtml.includes("<img src=x") &&
      injectedHtml.includes("&lt;img src=x"),
  ]);

  for (const [label, ok] of checks) {
    console.log(ok ? "PASS" : "FAIL", "-", label);
    if (!ok) process.exitCode = 1;
  }
}
main();
```

Run: `node_modules/.bin/tsx scripts/_verify-email.tsx`
Expected output: five `PASS` lines, exit code 0.

- [ ] **Step 5: Delete the verification script**

```bash
rm scripts/_verify-email.tsx
```

- [ ] **Step 6: Confirm no call sites broke**

```bash
grep -rn "notifyPaymentConfirmed\|notifyOrderDispatched\|notifyDeliveryPendingConfirmation\|notifyDeliveryAccepted\|notifyDisputeRaised\|notifyDisputeAcknowledged\|notifyRefundIssued\|notifyArbitrationStarted\|notifyOrderCancelled\|notifyNewMessage" actions/ | grep -v "src/lib/order-notifications"
```
Expected: every match is a call site (an import + usage), none reference a function name not defined in Step 3.

- [ ] **Step 7: Commit**

```bash
git add lib/email/templates/order-update.tsx src/lib/order-notifications.tsx
git commit -m "Convert order-notifications to shared React Email layout, fix unescaped user text"
```

---

### Task 8: Convert the two arbitration inline emails to React Email components

**Files:**
- Create: `lib/email/templates/arbitration-consent-request.tsx`
- Create: `lib/email/templates/arbitration-resolved.tsx`
- Modify: `app/api/admin/disputes/[transactionId]/route.ts:187-238`
- Modify: `app/api/disputes/[transactionId]/consent/route.ts:312-354`

**Interfaces:**
- Produces: `ArbitrationConsentRequestEmail(props: { actionLabel: string; role: string; notes?: string; dashboardHref: string })` (default export) and `ArbitrationResolvedEmail(props: { actionLabel: string; dashboardHref: string })` (default export).

- [ ] **Step 1: Create `lib/email/templates/arbitration-consent-request.tsx`**

```tsx
import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, colors, paragraph, title } from "@/lib/email/theme";

interface ArbitrationConsentRequestEmailProps {
  actionLabel: string;
  role: string;
  notes?: string;
  dashboardHref: string;
}

export default function ArbitrationConsentRequestEmail({
  actionLabel,
  role,
  notes,
  dashboardHref,
}: ArbitrationConsentRequestEmailProps) {
  return (
    <EmailLayout
      preview={`Consent required: ${actionLabel}`}
      eyebrowLabel="Survex Arbitration"
      accent="warning"
    >
      <Text style={title}>Consent required: {actionLabel}</Text>
      <Text style={paragraph}>
        Following our arbitration review, the Survex team has proposed the
        following resolution for your dispute:
      </Text>
      <Section style={proposalBox}>
        <Text style={proposalLabel}>{actionLabel}</Text>
        {notes && <Text style={proposalNotes}>{notes}</Text>}
      </Section>
      <Text style={paragraph}>
        As the <strong>{role}</strong> on this transaction, you have{" "}
        <strong>24 hours</strong> to consent or reject this resolution via
        your order page.
      </Text>
      <Text style={mutedNote}>
        If either party rejects, or if no response is received within 24
        hours, the dispute will be escalated to TradeSafe for external
        arbitration.
      </Text>
      <Section style={buttonRow}>
        <Button style={buttonStyle("warning")} href={dashboardHref}>
          Review &amp; respond
        </Button>
      </Section>
    </EmailLayout>
  );
}

const proposalBox = {
  margin: "16px 0",
  padding: "16px",
  backgroundColor: "#fff7ed",
  border: "1px solid #fed7aa",
  borderRadius: "10px",
};

const proposalLabel = {
  margin: "0",
  fontSize: "16px",
  fontWeight: "700",
  color: colors.warning,
};

const proposalNotes = {
  margin: "8px 0 0",
  fontSize: "14px",
  color: colors.foreground,
};

const mutedNote = {
  fontSize: "13px",
  color: colors.mutedForeground,
  margin: "0 0 16px",
};
```

- [ ] **Step 2: Create `lib/email/templates/arbitration-resolved.tsx`**

```tsx
import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, colors, paragraph, title } from "@/lib/email/theme";

interface ArbitrationResolvedEmailProps {
  actionLabel: string;
  dashboardHref: string;
}

export default function ArbitrationResolvedEmail({
  actionLabel,
  dashboardHref,
}: ArbitrationResolvedEmailProps) {
  return (
    <EmailLayout
      preview={`Dispute resolved: ${actionLabel}`}
      eyebrowLabel="Survex Arbitration"
      accent="success"
    >
      <Text style={title}>Dispute resolved: {actionLabel}</Text>
      <Text style={paragraph}>
        Both parties have consented to the proposed resolution. The following
        action has been executed:
      </Text>
      <Section style={outcomeBox}>
        <Text style={outcomeLabel}>{actionLabel}</Text>
      </Section>
      <Section style={buttonRow}>
        <Button style={buttonStyle("success")} href={dashboardHref}>
          View order
        </Button>
      </Section>
    </EmailLayout>
  );
}

const outcomeBox = {
  margin: "16px 0",
  padding: "16px",
  backgroundColor: "#f0fdf4",
  border: "1px solid #bbf7d0",
  borderRadius: "10px",
};

const outcomeLabel = {
  margin: "0",
  fontSize: "16px",
  fontWeight: "700",
  color: colors.success,
};
```

- [ ] **Step 3: Wire `ArbitrationConsentRequestEmail` into `app/api/admin/disputes/[transactionId]/route.ts`**

Replace lines 189–238 (the `baseUrl`/`emailHtml` block and the `resend.emails.send` calls) with:

```ts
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

(This drops the local `emailHtml` template-literal function entirely — `actionLabel` and `baseUrl` above it, and the `Promise.allSettled`/return block below it, are unchanged.)

- [ ] **Step 4: Wire `ArbitrationResolvedEmail` into `app/api/disputes/[transactionId]/consent/route.ts`**

Replace lines 314–354 (the `baseUrl`/`outcomeHtml` block and the `resend.emails.send` calls) with:

```ts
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

(`actionLabel` above this block is unchanged; the `return NextResponse.json(...)` after it is unchanged.)

- [ ] **Step 5: Write and run a verification script**

Create `scripts/_verify-email.tsx` (temporary):

```tsx
import { render } from "@react-email/render";
import ArbitrationConsentRequestEmail from "@/lib/email/templates/arbitration-consent-request";
import ArbitrationResolvedEmail from "@/lib/email/templates/arbitration-resolved";

async function main() {
  const consent = await render(
    ArbitrationConsentRequestEmail({
      actionLabel: "Full Refund to Buyer",
      role: "buyer",
      notes: "Admin note",
      dashboardHref: "https://survex.co.za/customer-dashboard/orders/o1",
    }),
  );
  const resolved = await render(
    ArbitrationResolvedEmail({
      actionLabel: "Full Refund to Buyer",
      dashboardHref: "https://survex.co.za/customer-dashboard/orders/o1",
    }),
  );

  const checks: [string, boolean][] = [
    ["consent-request uses warning", consent.includes("#fc9a00")],
    ["consent-request has Survex Arbitration eyebrow", consent.includes("Survex Arbitration")],
    ["consent-request no old violet", !consent.includes("#5b21b6") && !consent.includes("#7c3aed")],
    ["resolved uses success", resolved.includes("#00a63e")],
    ["resolved no old emerald-800", !resolved.includes("#065f46")],
  ];
  for (const [label, ok] of checks) {
    console.log(ok ? "PASS" : "FAIL", "-", label);
    if (!ok) process.exitCode = 1;
  }
}
main();
```

Run: `node_modules/.bin/tsx scripts/_verify-email.tsx`
Expected output: five `PASS` lines, exit code 0.

- [ ] **Step 6: Delete the verification script**

```bash
rm scripts/_verify-email.tsx
```

- [ ] **Step 7: Commit**

```bash
git add lib/email/templates/arbitration-consent-request.tsx lib/email/templates/arbitration-resolved.tsx "app/api/admin/disputes/[transactionId]/route.ts" "app/api/disputes/[transactionId]/consent/route.ts"
git commit -m "Convert inline arbitration emails to shared React Email templates"
```

---

### Task 9: Final verification

**Files:** none (verification only)

- [ ] **Step 1: Confirm no old accent colors remain anywhere in email code**

```bash
grep -rln "#0f766e\|#b45309\|#1d4ed8\|#065f46\|#5b21b6\|#7c3aed\|#059669\|#0f172a" lib/email components/emails src/lib/order-notifications.tsx "app/api/emails" "app/api/admin/disputes" "app/api/disputes/[transactionId]/consent"
```
Expected: no output (empty).

- [ ] **Step 2: Confirm the duplicate welcome file is gone and no dangling imports reference it**

```bash
test -f components/emails/welcome.tsx && echo "STILL EXISTS — FAIL" || echo "deleted — OK"
grep -rn "components/emails/welcome" app lib src actions
```
Expected: "deleted — OK", and the grep returns no matches.

- [ ] **Step 3: Confirm no scratch verification script was left behind or staged**

```bash
test -f scripts/_verify-email.tsx && echo "LEFTOVER SCRIPT — FAIL" || echo "clean — OK"
git status --porcelain scripts/
```
Expected: "clean — OK", and `git status` shows nothing under `scripts/`.

- [ ] **Step 4: Typecheck**

```bash
npx tsc --noEmit
```
Expected: no output, exit code 0.

- [ ] **Step 5: Build**

```bash
npm run build
```
Expected: build completes successfully (`✓ Compiled successfully`).

- [ ] **Step 6: Commit (only if Steps 1–5 required any fixes)**

```bash
git add -A
git commit -m "Fix issues found during final email styling verification"
```

If Steps 1–5 all passed cleanly with no fixes needed, skip this step — there is nothing to commit.
