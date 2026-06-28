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
    role === "seller"
      ? "A dispute has been opened"
      : "Your dispute has been submitted";

  const bodyText =
    role === "seller"
      ? `A dispute has been opened on milestone "${milestoneTitle}" (R ${milestoneAmount}). You have 24 hours to respond in the conversation. Escrow funds remain locked until resolved.`
      : `Your dispute on milestone "${milestoneTitle}" (R ${milestoneAmount}) from ${businessName} has been submitted. Escrow funds are locked until the dispute is resolved.`;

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
                disputes, the case is automatically escalated to Survex
                arbitration.
              </Text>
            )}
            <Section style={buttonRow}>
              <Button style={button} href={chatUrl}>
                {role === "seller" ? "Respond to dispute" : "Open conversation"}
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
  color: "#b45309",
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

const quoteBlock = {
  margin: "16px 0",
  padding: "14px 18px",
  backgroundColor: "#fff7ed",
  borderLeft: "3px solid #f97316",
  borderRadius: "4px",
};

const quoteLabel = {
  fontSize: "11px",
  fontWeight: "700",
  color: "#9a3412",
  textTransform: "uppercase" as const,
  letterSpacing: "0.08em",
  margin: "0 0 6px",
};

const quoteText = {
  fontSize: "15px",
  lineHeight: "24px",
  color: "#374151",
  fontStyle: "italic" as const,
  margin: "0",
};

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
  color: "#b45309",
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

const buttonRow = { margin: "28px 0" };

const button = {
  backgroundColor: "#b45309",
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
