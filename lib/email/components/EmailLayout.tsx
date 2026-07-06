import * as React from "react";
import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Preview,
  Tailwind,
  Text,
} from "@react-email/components";
import {
  container,
  eyebrowStyle,
  FOOTER_COPY,
  footerText,
  hr,
  main,
  type EmailAccent,
} from "@/lib/email/theme";

interface EmailLayoutProps {
  preview: string;
  eyebrowLabel?: string;
  accent: EmailAccent;
  children: React.ReactNode;
}

export default function EmailLayout({
  preview,
  eyebrowLabel = "Survex",
  accent,
  children,
}: EmailLayoutProps) {
  return (
    <Html>
      <Head />
      <Preview>{preview}</Preview>
      <Tailwind>
        <Body style={main}>
          <Container style={container}>
            <Text style={eyebrowStyle(accent)}>{eyebrowLabel}</Text>
            {children}
            <Hr style={hr} />
            <Text style={footerText}>{FOOTER_COPY}</Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
