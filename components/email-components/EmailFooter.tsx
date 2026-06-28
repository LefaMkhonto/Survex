import * as React from "react";
import { Text } from "@react-email/components";

export default function EmailFooter() {
  return (
    <Text style={footer}>
      This email was sent by Survex to keep your escrow transaction on-platform.
      If you did not expect this message, you can safely ignore it.
    </Text>
  );
}

const footer = {
  color: "#6b7280",
  fontSize: "12px",
  lineHeight: "18px",
  margin: "24px 0 0",
};
