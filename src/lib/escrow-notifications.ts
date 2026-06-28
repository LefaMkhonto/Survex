type EscrowEmailEndpoint =
  | "delivery-confirmation"
  | "dispute"
  | "cancel-request"
  | "cancel-decision"
  | "in-transit";

function getBaseUrl() {
  return process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
}

async function sendEscrowEmail<TPayload extends Record<string, unknown>>(
  endpoint: EscrowEmailEndpoint,
  payload: TPayload,
) {
  const response = await fetch(
    `${getBaseUrl()}/api/emails/escrow/${endpoint}`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify(payload),
    },
  );

  const data = (await response.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  if (!response.ok) {
    const message =
      (data?.error as string | undefined) ||
      `Failed to send escrow email via ${endpoint}`;
    throw new Error(message);
  }

  return data;
}

export async function sendDeliveryConfirmationEmail(input: {
  to: string;
  transactionId: string;
}) {
  return sendEscrowEmail("delivery-confirmation", {
    email: input.to,
    transactionId: input.transactionId,
  });
}

export async function sendDisputeEmail(input: {
  to: string;
  transactionId: string;
}) {
  return sendEscrowEmail("dispute", {
    email: input.to,
    transactionId: input.transactionId,
  });
}

export async function sendCancelRequestEmail(input: {
  to: string;
  transactionId: string;
}) {
  return sendEscrowEmail("cancel-request", {
    email: input.to,
    transactionId: input.transactionId,
  });
}

export async function sendCancelDecisionEmail(input: {
  to: string;
  transactionId: string;
  accepted: boolean;
}) {
  return sendEscrowEmail("cancel-decision", {
    email: input.to,
    transactionId: input.transactionId,
    accepted: input.accepted,
  });
}

export async function sendInTransitEmail(input: {
  to: string;
  transactionId: string;
}) {
  return sendEscrowEmail("in-transit", {
    email: input.to,
    transactionId: input.transactionId,
  });
}
