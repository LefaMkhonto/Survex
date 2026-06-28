import * as React from "react";
import {
  Body,
  Button,
  Container,
  Head,
  Hr,
  Html,
  Preview,
  Row,
  Column,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";

export interface OrderLineItem {
  title: string;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
}

interface OrderReceiptBuyerEmailProps {
  orderId: string;
  businessName: string;
  items: OrderLineItem[];
  total: string;
  deliveryAddress?: string;
}

export default function OrderReceiptBuyerEmail({
  orderId,
  businessName,
  items,
  total,
  deliveryAddress,
}: OrderReceiptBuyerEmailProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const shortId = orderId.slice(0, 8);

  return (
    <Html>
      <Head />
      <Preview>Your order from {businessName} is confirmed — ref {shortId}</Preview>
      <Tailwind>
        <Body style={main}>
          <Container style={container}>
            <Text style={eyebrow}>Survex</Text>
            <Text style={title}>Order confirmed</Text>
            <Text style={paragraph}>
              Your payment is secured in escrow. Here is your receipt from{" "}
              <strong>{businessName}</strong>.
            </Text>

            <Section style={tableSection}>
              <Row style={tableHeader}>
                <Column style={colItem}><Text style={headerText}>Item</Text></Column>
                <Column style={colQty}><Text style={headerText}>Qty</Text></Column>
                <Column style={colPrice}><Text style={headerTextRight}>Total</Text></Column>
              </Row>
              <Hr style={divider} />
              {items.map((item, i) => (
                <Row key={i} style={tableRow}>
                  <Column style={colItem}>
                    <Text style={cellText}>{item.title}</Text>
                  </Column>
                  <Column style={colQty}>
                    <Text style={cellText}>{item.quantity}</Text>
                  </Column>
                  <Column style={colPrice}>
                    <Text style={cellTextRight}>R {item.lineTotal}</Text>
                  </Column>
                </Row>
              ))}
              <Hr style={divider} />
              <Row style={tableRow}>
                <Column style={colItem}><Text style={totalLabel}>Total</Text></Column>
                <Column style={colQty}></Column>
                <Column style={colPrice}><Text style={totalValue}>R {total}</Text></Column>
              </Row>
            </Section>

            {deliveryAddress && (
              <Text style={paragraph}>
                <strong>Delivery address:</strong> {deliveryAddress}
              </Text>
            )}

            <Text style={muted}>Order ref: {shortId}</Text>

            <Text style={paragraph}>
              The seller has been notified. You will receive a notification when
              your order is dispatched. Funds are only released once you confirm
              delivery.
            </Text>

            <Section style={buttonRow}>
              <Button
                style={button}
                href={`${baseUrl}/customer-dashboard/orders/${orderId}`}
              >
                Track your order
              </Button>
            </Section>

            <Hr style={hr} />
            <Text style={footer}>
              Survex — South Africa's escrow-protected marketplace.
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

const main = {
  backgroundColor: "#f8fafc",
  fontFamily:
    '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Oxygen-Sans,Ubuntu,Cantarell,"Helvetica Neue",sans-serif',
};

const container = {
  margin: "0 auto",
  padding: "40px 24px 48px",
  maxWidth: "640px",
  backgroundColor: "#ffffff",
  borderRadius: "20px",
  border: "1px solid #e5e7eb",
};

const eyebrow = {
  color: "#0f766e",
  fontSize: "12px",
  fontWeight: "700",
  letterSpacing: "0.08em",
  textTransform: "uppercase" as const,
  margin: "0 0 12px",
};

const title = {
  fontSize: "28px",
  lineHeight: "36px",
  fontWeight: "700",
  color: "#111827",
  margin: "0 0 16px",
};

const paragraph = {
  fontSize: "16px",
  lineHeight: "26px",
  color: "#374151",
  margin: "16px 0",
};

const tableSection = {
  margin: "24px 0",
  backgroundColor: "#f8fafc",
  borderRadius: "10px",
  padding: "4px 16px",
  border: "1px solid #e5e7eb",
};

const tableHeader = { margin: "0" };
const tableRow = { margin: "0" };

const headerText = {
  fontSize: "12px",
  fontWeight: "700",
  color: "#6b7280",
  textTransform: "uppercase" as const,
  letterSpacing: "0.05em",
  margin: "12px 0",
};

const headerTextRight = {
  ...headerText,
  textAlign: "right" as const,
};

const cellText = {
  fontSize: "15px",
  color: "#374151",
  margin: "10px 0",
};

const cellTextRight = {
  ...cellText,
  textAlign: "right" as const,
};

const totalLabel = {
  fontSize: "15px",
  fontWeight: "700",
  color: "#111827",
  margin: "12px 0",
};

const totalValue = {
  fontSize: "15px",
  fontWeight: "700",
  color: "#0f766e",
  textAlign: "right" as const,
  margin: "12px 0",
};

const colItem = { width: "55%" };
const colQty = { width: "15%" };
const colPrice = { width: "30%" };

const divider = { borderColor: "#e5e7eb", margin: "4px 0" };

const muted = {
  fontSize: "13px",
  color: "#94a3b8",
  margin: "0 0 16px",
};

const buttonRow = { margin: "28px 0" };

const button = {
  backgroundColor: "#0f766e",
  borderRadius: "10px",
  color: "#ffffff",
  fontSize: "16px",
  fontWeight: "700",
  textDecoration: "none",
  display: "inline-block",
  padding: "14px 24px",
};

const hr = { borderColor: "#e5e7eb", margin: "28px 0 16px" };

const footer = {
  color: "#6b7280",
  fontSize: "12px",
  lineHeight: "18px",
  margin: "0",
};
