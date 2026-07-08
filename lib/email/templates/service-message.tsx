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

interface ServiceMessageEmailProps {
  senderName: string;
  messageBody: string;
  conversationId: string;
  role: "buyer" | "seller";
  listingTitle?: string;
  attachmentSummary?: string | null;
}

export default function ServiceMessageEmail({
  senderName,
  messageBody,
  conversationId,
  role,
  listingTitle,
  attachmentSummary,
}: ServiceMessageEmailProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const chatUrl =
    role === "seller"
      ? `${baseUrl}/dashboard/chats/${conversationId}`
      : `${baseUrl}/customer-dashboard/chats/${conversationId}`;

  const hasBody = messageBody.trim().length > 0;
  const preview = hasBody
    ? messageBody.slice(0, 90)
    : attachmentSummary || "New message";

  return (
    <EmailLayout preview={`${senderName}: ${preview}`} accent="primary">
      <Text style={title}>
        New message{listingTitle ? ` about ${listingTitle}` : ""}
      </Text>
      <Text style={paragraph}>
        <strong>{senderName}</strong> sent you a message:
      </Text>
      {attachmentSummary && (
        <Text style={paragraph}>{attachmentSummary}</Text>
      )}
      {hasBody && (
        <div style={quote}>
          <Text style={quoteText}>
            {messageBody.length > 300
              ? `${messageBody.slice(0, 300)}…`
              : messageBody}
          </Text>
        </div>
      )}
      <Text style={paragraph}>
        Reply through your dashboard to keep the conversation on-platform.
      </Text>
      <Section style={buttonRow}>
        <Button style={buttonStyle("primary")} href={chatUrl}>
          Open conversation
        </Button>
      </Section>
    </EmailLayout>
  );
}

const quote = {
  margin: "0 0 16px",
  padding: "16px 20px",
  backgroundColor: colors.background,
  borderLeft: `3px solid ${colors.primary}`,
  borderRadius: "4px",
};

const quoteText = {
  fontSize: "15px",
  lineHeight: "24px",
  color: colors.foreground,
  fontStyle: "italic" as const,
  margin: "0",
};
