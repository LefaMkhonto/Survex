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
