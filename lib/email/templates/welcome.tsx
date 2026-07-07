import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import { buttonRow, buttonStyle, paragraph, title } from "@/lib/email/theme";

interface WelcomeSurvexEmailProps {
  name: string;
}

export default function WelcomeSurvexEmail({ name }: WelcomeSurvexEmailProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

  return (
    <EmailLayout
      preview="Welcome to Survex — South Africa's escrow-protected marketplace"
      accent="primary"
    >
      <Text style={title}>Welcome, {name}!</Text>
      <Text style={paragraph}>
        You're now part of Survex — South Africa's marketplace where
        every transaction is protected by escrow. Browse services, connect
        with businesses, and pay with confidence knowing your funds are only
        released once you're satisfied.
      </Text>
      <Text style={paragraph}>
        Get started by completing your profile or browsing listings near you.
      </Text>
      <Section style={buttonRow}>
        <Button style={buttonStyle("primary")} href={`${baseUrl}/browse`}>
          Browse listings
        </Button>
      </Section>
    </EmailLayout>
  );
}
