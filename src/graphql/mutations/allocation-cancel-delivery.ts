import { gql } from "graphql-request";
import { getTradeSafeClient } from "@/src/lib/tradesafe-client";

const mutation = gql`
  mutation allocationCancelDelivery($id: ID!) {
    allocationCancelDelivery(id: $id) {
      id
      state
    }
  }
`;

export async function allocationCancelDelivery(input: {
  allocationId: string | null | undefined;
}) {
  const client = await getTradeSafeClient();
  const variables = {
    id: input.allocationId,
  };

  const data = await client.request(mutation, variables);
  return data;
}
