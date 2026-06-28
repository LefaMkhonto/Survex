import { gql } from "graphql-request";
import { getTradeSafeClient } from "@/src/lib/tradesafe-client";

type AllocationInput = {
  title: string;
  description: string;
  value: number;
  sequence: number;
  daysToDeliver?: number;
  daysToInspect?: number;
};

function escapeGraphQLString(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\"/g, '\\\"');
}

function requireToken(
  token: string | null | undefined,
  role: "BUYER" | "SELLER" | "AGENT",
) {
  const normalized = token?.trim() || "";
  if (!normalized) {
    throw new Error(`TradeSafe ${role} token is missing`);
  }
  return normalized;
}

export async function createTransactionWithAllocations(input: {
  title: string;
  description: string;
  buyerToken: string | null | undefined;
  sellerToken: string | null | undefined;
  agentToken: string;
  agentFee: number;
  allocations: AllocationInput[];
}) {
  const client = await getTradeSafeClient();
  const buyerToken = requireToken(input.buyerToken, "BUYER");
  const sellerToken = requireToken(input.sellerToken, "SELLER");
  const agentToken = requireToken(input.agentToken, "AGENT");

  const sortedAllocations = [...input.allocations].sort(
    (a, b) => a.sequence - b.sequence,
  );

  const allocationsBlock = sortedAllocations
    .map(
      (allocation) => `
      {
        title: "${escapeGraphQLString(allocation.title)}"
        description: "${escapeGraphQLString(allocation.description)}"
        value: ${allocation.value}
        daysToDeliver: ${allocation.daysToDeliver ?? 100}
        daysToInspect: ${allocation.daysToInspect ?? 100}
      }
    `,
    )
    .join("\n");

  const mutation = gql`
    mutation transactionCreateWithAllocations {
      transactionCreate(
        input: {
          title: "${escapeGraphQLString(input.title)}"
          description: "${escapeGraphQLString(input.description)}"
          industry: GENERAL_GOODS_SERVICES
          currency: ZAR
          feeAllocation: AGENT
          allocations: {
            create: [${allocationsBlock}]
          }
          parties: {
            create: [
              { token: "${escapeGraphQLString(buyerToken)}", role: BUYER }
              { token: "${escapeGraphQLString(sellerToken)}", role: SELLER }
              {
                token: "${escapeGraphQLString(agentToken)}"
                role: AGENT
                fee: ${input.agentFee}
                feeType: FLAT
                feeAllocation: SELLER
              }
            ]
          }
        }
      ) {
        id
        createdAt
        allocations {
          id
          title
          description
          value
          state
        }
      }
    }
  `;

  let data: unknown;
  try {
    data = await client.request(mutation);
  } catch (error) {
    const raw = JSON.stringify(error);
    if (
      raw.includes("parties_token_id_foreign") ||
      raw.includes("Key (token_id)=")
    ) {
      throw new Error(
        "TradeSafe rejected one of the party tokens (BUYER, SELLER, or AGENT). Refresh stored profile tokens and verify TRADESAFE_AGENT_TOKEN.",
      );
    }
    throw error;
  }

  const allocations =
    (data as any)?.transactionCreate?.allocations?.map(
      (allocation: any, index: number) => ({
        ...allocation,
        sequence: sortedAllocations[index]?.sequence ?? index,
      }),
    ) ?? [];

  return {
    ...(data as any),
    sequenceMappedAllocations: allocations,
  };
}
