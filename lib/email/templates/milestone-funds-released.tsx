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
