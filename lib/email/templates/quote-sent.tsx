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
