import * as React from "react";
import { Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { paragraph, title } from "@/lib/email/theme";

interface EscrowInTransitEmailProps {
  transactionId: string;
}

export const EscrowInTransitEmail = ({
  transactionId,
}: EscrowInTransitEmailProps) => {
  return (
    <EmailLayout
      preview="Your order is on its way"
      eyebrowLabel="Survex"
      accent="primary"
    >
      <Text style={title}>Your order is on its way</Text>
      <Text style={paragraph}>
        Good news — the seller has dispatched your order.
      </Text>
      <Text style={paragraph}>
        You will be notified once the seller confirms delivery. At that point
        you will have 24 hours to accept or dispute.
      </Text>
      <Text style={paragraph}>
        Order reference: <strong>{transactionId}</strong>
      </Text>
      <Text style={paragraph}>
        Visit your dashboard to track the order and see any courier details
        the seller provided.
      </Text>
    </EmailLayout>
  );
};

EscrowInTransitEmail.PreviewProps = {
  transactionId: "escrow_txn_123",
} as EscrowInTransitEmailProps;

export default EscrowInTransitEmail;
