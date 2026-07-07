import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, colors, paragraph, title } from "@/lib/email/theme";

interface ArbitrationConsentRequestEmailProps {
  actionLabel: string;
  role: string;
  notes?: string;
  dashboardHref: string;
}

export default function ArbitrationConsentRequestEmail({
  actionLabel,
  role,
  notes,
  dashboardHref,
}: ArbitrationConsentRequestEmailProps) {
  return (
    <EmailLayout
      preview={`Consent required: ${actionLabel}`}
      eyebrowLabel="Survex Arbitration"
      accent="warning"
    >
      <Text style={title}>Consent required: {actionLabel}</Text>
      <Text style={paragraph}>
        Following our arbitration review, the Survex team has proposed the
        following resolution for your dispute:
      </Text>
      <Section style={proposalBox}>
        <Text style={proposalLabel}>{actionLabel}</Text>
        {notes && <Text style={proposalNotes}>{notes}</Text>}
      </Section>
      <Text style={paragraph}>
        As the <strong>{role}</strong> on this transaction, you have{" "}
        <strong>24 hours</strong> to consent or reject this resolution via
        your order page.
      </Text>
      <Text style={mutedNote}>
        If either party rejects, or if no response is received within 24
        hours, the dispute will be escalated to TradeSafe for external
        arbitration.
      </Text>
      <Section style={buttonRow}>
        <Button style={buttonStyle("warning")} href={dashboardHref}>
          Review &amp; respond
        </Button>
      </Section>
    </EmailLayout>
  );
}

const proposalBox = {
  margin: "16px 0",
  padding: "16px",
  backgroundColor: "#fff7ed",
  border: "1px solid #fed7aa",
  borderRadius: "10px",
};

const proposalLabel = {
  margin: "0",
  fontSize: "16px",
  fontWeight: "700",
  color: colors.warning,
};

const proposalNotes = {
  margin: "8px 0 0",
  fontSize: "14px",
  color: colors.foreground,
};

const mutedNote = {
  fontSize: "13px",
  color: colors.mutedForeground,
  margin: "0 0 16px",
};
