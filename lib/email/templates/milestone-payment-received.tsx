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
