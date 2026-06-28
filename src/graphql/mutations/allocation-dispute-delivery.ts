import { gql } from "graphql-request";
import { getTradeSafeClient } from "@/src/lib/tradesafe-client";

const mutation = gql`
  mutation allocationDisputeDelivery($id: ID!, $comment: String!) {
    allocationDisputeDelivery(id: $id, comment: $comment) {
      id
      state
    }
  }
`;

export async function allocationDisputeDelivery(input: {
  allocationId: string | null | undefined;
  comment: string;
}) {
  const client = await getTradeSafeClient();
  const variables = {
    id: input.allocationId,
    comment: input.comment,
  };

  const data = await client.request(mutation, variables);
  return data;
}
