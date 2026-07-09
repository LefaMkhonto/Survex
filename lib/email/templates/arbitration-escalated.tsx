import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, paragraph, title } from "@/lib/email/theme";

interface ArbitrationEscalatedEmailProps {
  reason: "admin_escalated" | "party_rejected";
  role: "buyer" | "seller";
  dashboardHref: string;
}

export default function ArbitrationEscalatedEmail({
  reason,
  role,
  dashboardHref,
}: ArbitrationEscalatedEmailProps) {
  const bodyText =
    reason === "admin_escalated"
      ? "An administrator has escalated this case to TradeSafe for external arbitration. TradeSafe's team will now review the case directly and provide a final decision."
      : "The proposed resolution was not accepted by both parties, so this case has been escalated to TradeSafe for external arbitration. TradeSafe's team will now review the case directly.";

  return (
    <EmailLayout
      preview="Your case has been escalated to TradeSafe"
      eyebrowLabel="Survex Arbitration"
      accent="destructive"
    >
      <Text style={title}>Escalated to TradeSafe</Text>
      <Text style={paragraph}>{bodyText}</Text>
      <Text style={paragraph}>
        As the <strong>{role}</strong> on this transaction, you can track its
        status from your dashboard.
      </Text>
      <Section style={buttonRow}>
        <Button style={buttonStyle("destructive")} href={dashboardHref}>
          View transaction
        </Button>
      </Section>
    </EmailLayout>
  );
}
