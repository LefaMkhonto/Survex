import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, paragraph, title } from "@/lib/email/theme";

interface EscrowCancelDecisionEmailProps {
  transactionId: string;
  accepted: boolean;
}

export const EscrowCancelDecisionEmail = ({
  transactionId,
  accepted,
}: EscrowCancelDecisionEmailProps) => {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const accent = accepted ? "success" : "warning";

  return (
    <EmailLayout
      preview={
        accepted
          ? "Your escrow cancellation was approved"
          : "Your escrow cancellation was rejected"
      }
      eyebrowLabel="Survex Escrow"
      accent={accent}
    >
      <Text style={title}>
        {accepted ? "Cancellation approved" : "Cancellation rejected"}
      </Text>
      <Text style={paragraph}>
        Transaction <strong>{transactionId}</strong> was{" "}
        {accepted ? "cancelled and refunded" : "kept active"}.
      </Text>
      <Text style={paragraph}>
        {accepted
          ? "The seller accepted your cancellation request, so the escrow flow has been closed on-platform."
          : "The seller rejected your cancellation request, so the dispute remains active in the platform chat."}
      </Text>
      <Section style={buttonRow}>
        <Button style={buttonStyle(accent)} href={`${baseUrl}/dashboard`}>
          Open dashboard
        </Button>
      </Section>
    </EmailLayout>
  );
};

EscrowCancelDecisionEmail.PreviewProps = {
  transactionId: "escrow_txn_123",
  accepted: true,
} as EscrowCancelDecisionEmailProps;

export default EscrowCancelDecisionEmail;
