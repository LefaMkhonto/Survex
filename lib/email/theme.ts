export type EmailAccent = "primary" | "success" | "warning" | "destructive";

export const colors = {
  background: "#f9fafc",
  cardBackground: "#ffffff",
  cardBorder: "#e4e6ea",
  foreground: "#0a0a0a",
  mutedForeground: "#6f737a",
  primary: "#155dfc",
  success: "#00a63e",
  warning: "#fc9a00",
  destructive: "#e7000b",
} as const;

const accentColor: Record<EmailAccent, string> = {
  primary: colors.primary,
  success: colors.success,
  warning: colors.warning,
  destructive: colors.destructive,
};

export const fontFamily =
  '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Oxygen-Sans,Ubuntu,Cantarell,"Helvetica Neue",sans-serif';

export const FOOTER_COPY =
  "Survex — South Africa's escrow-protected marketplace. If you did not expect this message, you can safely ignore it.";

export const main = {
  backgroundColor: colors.background,
  fontFamily,
};

export const container = {
  margin: "0 auto",
  padding: "40px 24px 48px",
  maxWidth: "640px",
  backgroundColor: colors.cardBackground,
  borderRadius: "20px",
  border: `1px solid ${colors.cardBorder}`,
};

export function eyebrowStyle(accent: EmailAccent) {
  return {
    color: accentColor[accent],
    fontSize: "12px",
    fontWeight: "700",
    letterSpacing: "0.08em",
    textTransform: "uppercase" as const,
    margin: "0 0 12px",
  };
}

export const title = {
  fontSize: "28px",
  lineHeight: "36px",
  fontWeight: "700",
  color: colors.foreground,
  margin: "0 0 16px",
};

export const paragraph = {
  fontSize: "16px",
  lineHeight: "26px",
  color: colors.foreground,
  margin: "16px 0",
};

export const mutedText = {
  fontSize: "13px",
  color: colors.mutedForeground,
  margin: "0 0 16px",
};

export const hr = {
  borderColor: colors.cardBorder,
  margin: "28px 0 16px",
};

export const footerText = {
  color: colors.mutedForeground,
  fontSize: "12px",
  lineHeight: "18px",
  margin: "0",
};

export const buttonRow = { margin: "28px 0" };

export function buttonStyle(accent: EmailAccent) {
  return {
    backgroundColor: accentColor[accent],
    borderRadius: "10px",
    color: "#ffffff",
    fontSize: "16px",
    fontWeight: "700",
    textDecoration: "none",
    display: "inline-block",
    padding: "14px 24px",
  } as const;
}
