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
