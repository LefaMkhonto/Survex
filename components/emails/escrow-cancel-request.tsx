import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, paragraph, title } from "@/lib/email/theme";

interface EscrowCancelRequestEmailProps {
  transactionId: string;
}

export const EscrowCancelRequestEmail = ({
  transactionId,
}: EscrowCancelRequestEmailProps) => {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

  return (
    <EmailLayout
      preview="Buyer requested cancellation on your escrow transaction"
      eyebrowLabel="Survex Escrow"
      accent="warning"
    >
      <Text style={title}>Cancellation requested</Text>
      <Text style={paragraph}>
        The buyer requested cancellation for transaction{" "}
        <strong>{transactionId}</strong>.
      </Text>
      <Text style={paragraph}>
        You can accept the cancellation to refund the buyer, or reject it to
        keep the dispute active in the platform.
      </Text>
      <Section style={buttonRow}>
        <Button style={buttonStyle("warning")} href={`${baseUrl}/dashboard`}>
          Review request
        </Button>
      </Section>
    </EmailLayout>
  );
};

EscrowCancelRequestEmail.PreviewProps = {
  transactionId: "escrow_txn_123",
} as EscrowCancelRequestEmailProps;

export default EscrowCancelRequestEmail;
