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

interface ServiceMessageEmailProps {
  senderName: string;
  messageBody: string;
  conversationId: string;
  role: "buyer" | "seller";
  listingTitle?: string;
}

export default function ServiceMessageEmail({
  senderName,
  messageBody,
  conversationId,
  role,
  listingTitle,
}: ServiceMessageEmailProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const chatUrl =
    role === "seller"
      ? `${baseUrl}/dashboard/chats/${conversationId}`
      : `${baseUrl}/customer-dashboard/chats/${conversationId}`;

  const preview = messageBody.slice(0, 90);

  return (
    <Html>
      <Head />
      <Preview>{senderName}: {preview}</Preview>
      <Tailwind>
        <Body style={main}>
          <Container style={container}>
            <Text style={eyebrow}>Survex</Text>
            <Text style={title}>New message{listingTitle ? ` about ${listingTitle}` : ""}</Text>
            <Text style={paragraph}>
              <strong>{senderName}</strong> sent you a message:
            </Text>
            <div style={quote}>
              <Text style={quoteText}>
                {messageBody.length > 300
                  ? `${messageBody.slice(0, 300)}…`
                  : messageBody}
              </Text>
            </div>
            <Text style={paragraph}>
              Reply through your dashboard to keep the conversation on-platform.
            </Text>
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

const quote = {
  margin: "0 0 16px",
  padding: "16px 20px",
  backgroundColor: "#f8fafc",
  borderLeft: "3px solid #0f766e",
  borderRadius: "4px",
};

const quoteText = {
  fontSize: "15px",
  lineHeight: "24px",
  color: "#374151",
  fontStyle: "italic" as const,
  margin: "0",
};

const buttonRow = {
  margin: "28px 0",
};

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

const hr = {
  borderColor: "#e5e7eb",
  margin: "28px 0 16px",
};

const footer = {
  color: "#6b7280",
  fontSize: "12px",
  lineHeight: "18px",
  margin: "0",
};
