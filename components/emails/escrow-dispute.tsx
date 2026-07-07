import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, paragraph, title } from "@/lib/email/theme";

interface EscrowDisputeEmailProps {
  transactionId: string;
}

export const EscrowDisputeEmail = ({ transactionId }: EscrowDisputeEmailProps) => {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

  return (
    <EmailLayout
      preview="A dispute was opened on your escrow transaction"
      eyebrowLabel="Survex Escrow"
      accent="destructive"
    >
      <Text style={title}>A dispute is now active</Text>
      <Text style={paragraph}>
        Transaction <strong>{transactionId}</strong> has been disputed by the
        buyer. The platform conversation is now the source of truth for the
        next step.
      </Text>
      <Section style={buttonRow}>
        <Button style={buttonStyle("destructive")} href={`${baseUrl}/dashboard`}>
          Open dashboard
        </Button>
      </Section>
      <Text style={paragraph}>
        Please review the chat thread and respond there. TradeSafe funds
        remain locked until the transaction is resolved.
      </Text>
    </EmailLayout>
  );
};

EscrowDisputeEmail.PreviewProps = {
  transactionId: "escrow_txn_123",
} as EscrowDisputeEmailProps;

export default EscrowDisputeEmail;
