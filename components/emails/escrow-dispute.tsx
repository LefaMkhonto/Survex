import EmailFooter from "@/components/email-components/EmailFooter";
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
import * as React from "react";

interface EscrowDisputeEmailProps {
  transactionId: string;
}

export const EscrowDisputeEmail = ({
  transactionId,
}: EscrowDisputeEmailProps) => {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

  return (
    <Html>
      <Head />
      <Preview>A dispute was opened on your escrow transaction</Preview>
      <Tailwind>
        <Body style={main}>
          <Container style={container}>
            <Text style={eyebrow}>Survex Escrow</Text>
            <Text style={title}>A dispute is now active</Text>
            <Text style={paragraph}>
              Transaction <strong>{transactionId}</strong> has been disputed by
              the buyer. The platform conversation is now the source of truth
              for the next step.
            </Text>
            <Section style={buttonRow}>
              <Button style={button} href={`${baseUrl}/dashboard`}>
                Open dashboard
              </Button>
            </Section>
            <Text style={paragraph}>
              Please review the chat thread and respond there. TradeSafe funds
              remain locked until the transaction is resolved.
            </Text>
            <Hr style={hr} />
            <EmailFooter />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
};

EscrowDisputeEmail.PreviewProps = {
  transactionId: "escrow_txn_123",
} as EscrowDisputeEmailProps;

export default EscrowDisputeEmail;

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

const buttonRow = {
  margin: "28px 0",
};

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

const hr = {
  borderColor: "#e5e7eb",
  margin: "28px 0 0",
};
