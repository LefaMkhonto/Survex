import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, colors, paragraph, title } from "@/lib/email/theme";

interface ArbitrationOpenedEmailProps {
  role: "buyer" | "seller";
  dashboardHref: string;
}

export default function ArbitrationOpenedEmail({
  role,
  dashboardHref,
}: ArbitrationOpenedEmailProps) {
  return (
    <EmailLayout
      preview="Your transaction has entered Survex arbitration"
      eyebrowLabel="Survex Arbitration"
      accent="destructive"
    >
      <Text style={title}>Your transaction has entered arbitration</Text>
      <Text style={paragraph}>
        This transaction has been escalated to Survex&apos;s internal
        arbitration process. Funds remain frozen while our team reviews the
        case.
      </Text>
      <Section style={noticeBox}>
        <Text style={noticeLabel}>What happens next</Text>
        <Text style={noticeText}>
          A member of the Survex team will review the case and reach out with
          a proposed resolution or next step.
        </Text>
      </Section>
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

const noticeBox = {
  margin: "16px 0",
  padding: "16px",
  backgroundColor: "#fef2f2",
  border: "1px solid #fecaca",
  borderRadius: "10px",
};

const noticeLabel = {
  margin: "0",
  fontSize: "16px",
  fontWeight: "700",
  color: colors.destructive,
};

const noticeText = {
  margin: "8px 0 0",
  fontSize: "14px",
  color: colors.foreground,
};
