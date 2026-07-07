import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, colors, paragraph, title } from "@/lib/email/theme";

interface ArbitrationResolvedEmailProps {
  actionLabel: string;
  dashboardHref: string;
}

export default function ArbitrationResolvedEmail({
  actionLabel,
  dashboardHref,
}: ArbitrationResolvedEmailProps) {
  return (
    <EmailLayout
      preview={`Dispute resolved: ${actionLabel}`}
      eyebrowLabel="Survex Arbitration"
      accent="success"
    >
      <Text style={title}>Dispute resolved: {actionLabel}</Text>
      <Text style={paragraph}>
        Both parties have consented to the proposed resolution. The following
        action has been executed:
      </Text>
      <Section style={outcomeBox}>
        <Text style={outcomeLabel}>{actionLabel}</Text>
      </Section>
      <Section style={buttonRow}>
        <Button style={buttonStyle("success")} href={dashboardHref}>
          View order
        </Button>
      </Section>
    </EmailLayout>
  );
}

const outcomeBox = {
  margin: "16px 0",
  padding: "16px",
  backgroundColor: "#f0fdf4",
  border: "1px solid #bbf7d0",
  borderRadius: "10px",
};

const outcomeLabel = {
  margin: "0",
  fontSize: "16px",
  fontWeight: "700",
  color: colors.success,
};
