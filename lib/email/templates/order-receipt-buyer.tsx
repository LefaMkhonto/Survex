import * as React from "react";
import {
  Button,
  Column,
  Hr,
  Row,
  Section,
  Text,
} from "@react-email/components";
import EmailLayout from "@/lib/email/components/EmailLayout";
import {
  buttonRow,
  buttonStyle,
  colors,
  mutedText,
  paragraph,
  title,
} from "@/lib/email/theme";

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
    <EmailLayout
      preview={`Your order from ${businessName} is confirmed — ref ${shortId}`}
      accent="success"
    >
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

      <Text style={mutedText}>Order ref: {shortId}</Text>

      <Text style={paragraph}>
        The seller has been notified. You will receive a notification when
        your order is dispatched. Funds are only released once you confirm
        delivery.
      </Text>

      <Section style={buttonRow}>
        <Button
          style={buttonStyle("success")}
          href={`${baseUrl}/customer-dashboard/orders/${orderId}`}
        >
          Track your order
        </Button>
      </Section>
    </EmailLayout>
  );
}

const tableSection = {
  margin: "24px 0",
  backgroundColor: colors.background,
  borderRadius: "10px",
  padding: "4px 16px",
  border: `1px solid ${colors.cardBorder}`,
};

const tableHeader = { margin: "0" };
const tableRow = { margin: "0" };

const headerText = {
  fontSize: "12px",
  fontWeight: "700",
  color: colors.mutedForeground,
  textTransform: "uppercase" as const,
  letterSpacing: "0.05em",
  margin: "12px 0",
};

const headerTextRight = { ...headerText, textAlign: "right" as const };

const cellText = {
  fontSize: "15px",
  color: colors.foreground,
  margin: "10px 0",
};

const cellTextRight = { ...cellText, textAlign: "right" as const };

const totalLabel = {
  fontSize: "15px",
  fontWeight: "700",
  color: colors.foreground,
  margin: "12px 0",
};

const totalValue = {
  fontSize: "15px",
  fontWeight: "700",
  color: colors.success,
  textAlign: "right" as const,
  margin: "12px 0",
};

const colItem = { width: "55%" };
const colQty = { width: "15%" };
const colPrice = { width: "30%" };

const divider = { borderColor: colors.cardBorder, margin: "4px 0" };
