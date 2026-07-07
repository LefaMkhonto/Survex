import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, paragraph, title, type EmailAccent } from "@/lib/email/theme";

interface OrderUpdateEmailProps {
  title: string;
  paragraphs: React.ReactNode[];
  ctaLabel: string;
  ctaHref: string;
  accent: EmailAccent;
}

export default function OrderUpdateEmail({
  title: heading,
  paragraphs,
  ctaLabel,
  ctaHref,
  accent,
}: OrderUpdateEmailProps) {
  return (
    <EmailLayout preview={heading} accent={accent}>
      <Text style={title}>{heading}</Text>
      {paragraphs.map((p, i) => (
        <Text key={i} style={paragraph}>
          {p}
        </Text>
      ))}
      <Section style={buttonRow}>
        <Button style={buttonStyle(accent)} href={ctaHref}>
          {ctaLabel}
        </Button>
      </Section>
    </EmailLayout>
  );
}
