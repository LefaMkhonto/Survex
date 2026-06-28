import * as React from "react";
import {
  Body,
  Button,
  Container,
  Head,
  Hr,
  Html,
  Preview,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";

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
    role === "seller"
      ? "Milestone cancelled"
      : `Milestone cancelled by ${businessName}`;

  const bodyText =
    role === "seller"
      ? `Milestone "${milestoneTitle}" (R ${milestoneAmount}) has been cancelled. If funds were held in escrow, a refund will be processed by TradeSafe.`
      : `Milestone "${milestoneTitle}" (R ${milestoneAmount}) from ${businessName} has been cancelled. If funds were held in escrow, a refund will be processed by TradeSafe within 3–7 business days.`;

  return (
    <Html>
      <Head />
      <Preview>{titleText} — {milestoneTitle}</Preview>
      <Tailwind>
        <Body style={main}>
          <Container style={container}>
            <Text style={eyebrow}>Survex</Text>
            <Text style={title}>{titleText}</Text>
            <Text style={paragraph}>{bodyText}</Text>
            <Section style={badge}>
              <Text style={badgeLabel}>Cancelled milestone</Text>
              <Text style={badgeTitle}>{milestoneTitle}</Text>
              <Text style={badgeAmount}>R {milestoneAmount}</Text>
            </Section>
            <Section style={buttonRow}>
              <Button style={button} href={chatUrl}>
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
  color: "#0f172a",
  fontSize: "12px",
  fontWeight: "700",
  letterSpacing: "0.08em",
  textTransform: "uppercase" as const,
  margin: "0 0 12px",
};

const title = {
  fontSize: "28px",
  lineHeight: "36px",
  fontWeight: "700",
  color: "#111827",
  margin: "0 0 16px",
};

const paragraph = {
  fontSize: "16px",
  lineHeight: "26px",
  color: "#374151",
  margin: "16px 0",
};

const badge = {
  backgroundColor: "#f9fafb",
  border: "1px solid #e5e7eb",
  borderRadius: "10px",
  padding: "16px 20px",
  margin: "24px 0",
};

const badgeLabel = {
  fontSize: "11px",
  fontWeight: "700",
  color: "#6b7280",
  textTransform: "uppercase" as const,
  letterSpacing: "0.08em",
  margin: "0 0 4px",
};

const badgeTitle = {
  fontSize: "17px",
  fontWeight: "600",
  color: "#111827",
  margin: "0 0 4px",
};

const badgeAmount = {
  fontSize: "15px",
  color: "#374151",
  margin: "0",
};

const buttonRow = { margin: "28px 0" };

const button = {
  backgroundColor: "#0f172a",
  borderRadius: "10px",
  color: "#ffffff",
  fontSize: "16px",
  fontWeight: "700",
  textDecoration: "none",
  display: "inline-block",
  padding: "14px 24px",
};

const hr = { borderColor: "#e5e7eb", margin: "28px 0 16px" };

const footer = {
  color: "#6b7280",
  fontSize: "12px",
  lineHeight: "18px",
  margin: "0",
};
