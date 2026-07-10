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

interface WithdrawalCompletedEmailProps {
  amount: string;
  fee: string;
  netAmount: string;
  financesUrl: string;
}

export default function WithdrawalCompletedEmail({
  amount,
  fee,
  netAmount,
  financesUrl,
}: WithdrawalCompletedEmailProps) {
  return (
    <EmailLayout preview={`Withdrawal of R${amount} submitted`} accent="success">
      <Text style={title}>Withdrawal submitted</Text>
      <Text style={paragraph}>
        Your withdrawal request for R{amount} has been submitted to TradeSafe.
        A R{fee} withdrawal fee applies, so R{netAmount} will reach your bank
        account.
      </Text>
      <Section style={badge}>
        <Text style={badgeLabel}>Withdrawal requested</Text>
        <Text style={badgeAmount}>R{amount}</Text>
        <Text style={badgeDetail}>Fee: R{fee}</Text>
        <Text style={badgeDetail}>You&apos;ll receive: R{netAmount}</Text>
      </Section>
      <Section style={buttonRow}>
        <Button style={buttonStyle("success")} href={financesUrl}>
          View Finances
        </Button>
      </Section>
    </EmailLayout>
  );
}

const badge = {
  backgroundColor: "#f0fdf4",
  border: "1px solid #bbf7d0",
  borderRadius: "10px",
  padding: "16px 20px",
  margin: "24px 0",
};

const badgeLabel = {
  fontSize: "11px",
  fontWeight: "700",
  color: colors.success,
  textTransform: "uppercase" as const,
  letterSpacing: "0.08em",
  margin: "0 0 4px",
};

const badgeAmount = {
  fontSize: "17px",
  fontWeight: "600",
  color: colors.foreground,
  margin: "0 0 4px",
};

const badgeDetail = {
  fontSize: "14px",
  color: colors.mutedForeground,
  margin: "0",
};
