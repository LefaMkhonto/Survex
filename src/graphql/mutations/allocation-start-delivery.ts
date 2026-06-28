// will release the funds immediately to the buyer.

import { gql } from "graphql-request";
import { getTradeSafeClient } from "@/src/lib/tradesafe-client";

const mutation = gql`
  mutation AllocationStartDelivery($id: ID!) {
    allocationStartDelivery(id: $id) {
      id
      state
    }
  }
`;

export async function allocationStartDelivery(input: {
  allocationId: string | null | undefined;
  bearerToken?: string | null | undefined;
}) {
  const client = await getTradeSafeClient(input.bearerToken ?? undefined);
  const variables = {
    id: input.allocationId,
  };

  const data = await client.request(mutation, variables);
  return data;
}
