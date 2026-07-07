import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, paragraph, title } from "@/lib/email/theme";

interface EscrowDeliveryConfirmationEmailProps {
  transactionId: string;
}

export const EscrowDeliveryConfirmationEmail = ({
  transactionId,
}: EscrowDeliveryConfirmationEmailProps) => {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

  return (
    <EmailLayout
      preview="Your escrow order is ready for review"
      eyebrowLabel="Survex Escrow"
      accent="warning"
    >
      <Text style={title}>Delivery marked as complete</Text>
      <Text style={paragraph}>
        The seller marked transaction <strong>{transactionId}</strong> as
        delivered. Please review the order and confirm delivery if the work
        is correct.
      </Text>
      <Section style={buttonRow}>
        <Button
          style={buttonStyle("warning")}
          href={`${baseUrl}/customer-dashboard`}
        >
          Review transaction
        </Button>
      </Section>
      <Text style={paragraph}>
        If something is wrong, you can open a dispute directly in the
        platform chat so the transaction stays tracked in one place.
      </Text>
    </EmailLayout>
  );
};

EscrowDeliveryConfirmationEmail.PreviewProps = {
  transactionId: "escrow_txn_123",
} as EscrowDeliveryConfirmationEmailProps;

export default EscrowDeliveryConfirmationEmail;
