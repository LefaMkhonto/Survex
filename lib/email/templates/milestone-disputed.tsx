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
