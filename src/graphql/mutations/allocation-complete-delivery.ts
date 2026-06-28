// will send an email so that the user can accept the delivery of the funds or not
// will release after 24 if no communication

import { gql } from "graphql-request";
import { getTradeSafeClient } from "@/src/lib/tradesafe-client";

const mutation = gql`
  mutation allocationCompleteDelivery($id: ID!) {
    allocationCompleteDelivery(id: $id) {
      id
      state
    }
  }
`;

export async function allocationCompleteDelivery(input: {
  allocationId: string | null | undefined;
}) {
  const client = await getTradeSafeClient();
  const variables = {
    id: input.allocationId,
  };

  const data = await client.request(mutation, variables);
  return data;
}
