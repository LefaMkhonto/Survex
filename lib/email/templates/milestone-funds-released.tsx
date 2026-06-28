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

  const titleText =
    role === "seller" ? "Funds released to you" : "Delivery accepted";

  const bodyText =
    role === "seller"
      ? `The buyer accepted delivery for milestone "${milestoneTitle}". R ${milestoneAmount} has been released from escrow and will be processed by TradeSafe within 1–3 business days.`
      : `You accepted the delivery from ${businessName} for milestone "${milestoneTitle}" (R ${milestoneAmount}). Funds have been released to the seller.`;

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
              <Text style={badgeLabel}>Milestone completed</Text>
              <Text style={badgeTitle}>{milestoneTitle}</Text>
              <Text style={badgeAmount}>R {milestoneAmount} released</Text>
            </Section>
            {hasNextMilestone && nextMilestoneTitle && (
              <Text style={nextNotice}>
                <strong>Next up:</strong> "{nextMilestoneTitle}" is ready to
                begin.{" "}
                {role === "buyer"
                  ? "Initiate payment from your dashboard to get started."
                  : "Wait for the buyer to initiate the next payment."}
              </Text>
            )}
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
  color: "#0f766e",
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
  backgroundColor: "#f0fdf4",
  border: "1px solid #bbf7d0",
  borderRadius: "10px",
  padding: "16px 20px",
  margin: "24px 0",
};

const badgeLabel = {
  fontSize: "11px",
  fontWeight: "700",
  color: "#0f766e",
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
  color: "#0f766e",
  fontWeight: "600",
  margin: "0",
};

const nextNotice = {
  fontSize: "15px",
  lineHeight: "24px",
  color: "#374151",
  backgroundColor: "#eff6ff",
  border: "1px solid #bfdbfe",
  borderRadius: "8px",
  padding: "12px 16px",
  margin: "16px 0",
};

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

const hr = { borderColor: "#e5e7eb", margin: "28px 0 16px" };

const footer = {
  color: "#6b7280",
  fontSize: "12px",
  lineHeight: "18px",
  margin: "0",
};
