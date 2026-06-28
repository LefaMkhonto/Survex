import * as React from "react";
import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Hr,
  Html,
  Preview,
  Row,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";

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

  const titleText = () => {
    if (role === "seller") {
      return isAccepted
        ? `${buyerName ?? "The buyer"} accepted your quote`
        : `${buyerName ?? "The buyer"} declined your quote`;
    }
    return isAccepted
      ? "You accepted the quote"
      : "You declined the quote";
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
    <Html>
      <Head />
      <Preview>{titleText()}</Preview>
      <Tailwind>
        <Body style={main}>
          <Container style={container}>
            <Text style={eyebrow}>Survex</Text>
            <Text style={isAccepted ? titleAccepted : titleDeclined}>
              {titleText()}
            </Text>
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
              <Button style={isAccepted ? button : buttonSecondary} href={chatUrl}>
                Open conversation
              </Button>
            </Section>

            <Hr style={hr} />
            <Text style={footer}>
              Survex — South Africa's escrow-protected marketplace.
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

const main = {
  backgroundColor: "#f8fafc",
  fontFamily:
    '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Oxygen-Sans,Ubuntu,Cantarell,"Helvetica Neue",sans-serif',
};

const container = {
  margin: "0 auto",
  padding: "40px 24px 48px",
  maxWidth: "640px",
  backgroundColor: "#ffffff",
  borderRadius: "20px",
  border: "1px solid #e5e7eb",
};

const eyebrow = {
  color: "#0f766e",
  fontSize: "12px",
  fontWeight: "700",
  letterSpacing: "0.08em",
  textTransform: "uppercase" as const,
  margin: "0 0 12px",
};

const titleBase = {
  fontSize: "28px",
  lineHeight: "36px",
  fontWeight: "700",
  margin: "0 0 16px",
};

const titleAccepted = { ...titleBase, color: "#111827" };
const titleDeclined = { ...titleBase, color: "#111827" };

const paragraph = {
  fontSize: "16px",
  lineHeight: "26px",
  color: "#374151",
  margin: "16px 0",
};

const sectionLabel = {
  fontSize: "13px",
  fontWeight: "700",
  color: "#6b7280",
  textTransform: "uppercase" as const,
  letterSpacing: "0.05em",
  margin: "24px 0 8px",
};

const tableSection = {
  backgroundColor: "#f8fafc",
  borderRadius: "10px",
  padding: "4px 16px",
  border: "1px solid #e5e7eb",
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
  color: "#6b7280",
  textTransform: "uppercase" as const,
  letterSpacing: "0.05em",
  margin: "12px 0",
};

const headerTextRight = { ...headerText, textAlign: "right" as const };

const cellText = { fontSize: "15px", color: "#374151", margin: "10px 0" };
const cellTextRight = { ...cellText, textAlign: "right" as const };

const milestoneAmount = {
  fontSize: "15px",
  fontWeight: "600",
  color: "#0f766e",
  textAlign: "right" as const,
  margin: "10px 0",
};

const totalLabel = {
  fontSize: "15px",
  fontWeight: "700",
  color: "#111827",
  margin: "12px 0",
};

const totalValue = {
  fontSize: "15px",
  fontWeight: "700",
  color: "#0f766e",
  textAlign: "right" as const,
  margin: "12px 0",
};

const colDesc = { width: "55%" };
const colQty = { width: "15%" };
const colPrice = { width: "30%" };
const divider = { borderColor: "#e5e7eb", margin: "4px 0" };
const buttonRow = { margin: "28px 0" };

const button = {
  backgroundColor: "#0f766e",
  borderRadius: "10px",
  color: "#ffffff",
  fontSize: "16px",
  fontWeight: "700",
  textDecoration: "none",
  display: "inline-block",
  padding: "14px 24px",
};

const buttonSecondary = {
  ...button,
  backgroundColor: "#0f172a",
};

const hr = { borderColor: "#e5e7eb", margin: "28px 0 16px" };

const footer = {
  color: "#6b7280",
  fontSize: "12px",
  lineHeight: "18px",
  margin: "0",
};
