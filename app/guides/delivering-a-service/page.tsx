// app/guides/delivering-a-service/page.tsx
import { Guide, Step, Note, Shot } from "../_components/guide";

export const metadata = {
  title: "Delivering a service — Survex",
  description:
    "How to send a quote, manage milestones, mark work delivered, and receive payment as a service provider.",
};

export default function DeliveringAServiceGuide() {
  return (
    <Guide
      eyebrow="For sellers · Services"
      title="Delivering a service"
      intro={
        <>
          Once a buyer messages you about a service, the job moves through a
          clear sequence: you send a quote, they accept it, you work through
          milestones, and funds are released to you as each stage is approved.
          This guide covers the seller side of that journey.
        </>
      }
    >
      <Step n={1} title="Review the enquiry and discuss scope">
        <p>
          New enquiries appear under <strong>Chats</strong>. Open the
          conversation to read the buyer&apos;s message and any intake form
          answers they submitted. Use the chat to clarify scope, timeline, and
          deliverables before quoting — a well-scoped quote reduces revisions
          and disputes.
        </p>
        <Shot
          id="deliver-01-chat-enquiry"
          route="/dashboard/chats/[conversationId]"
          state="service conversation, buyer messages present, no quote sent yet"
          as="seller"
          caption="An open enquiry in the seller's chat view."
        />
      </Step>

      <Step n={2} title="Send a quote">
        <p>
          When you&apos;re ready to quote, tap <strong>Create quote</strong>
          inside the conversation. Build the quote by adding line items — each
          line is a piece of work or a cost. Then structure the payment into
          milestones: a deposit upfront, a mid-point delivery, a final sign-off.
          You decide how many milestones and what percentage each holds.
        </p>
        <Shot
          id="deliver-02-quote-builder"
          route="/dashboard/chats/[conversationId]"
          state="quote builder open, 2 line_items added, 2 milestones defined"
          as="seller"
          caption="The quote builder with line items and milestone splits."
        />
        <Note>
          Keep milestone amounts proportional to the work in each stage. A
          large upfront deposit can put buyers off; a large final payment
          increases your exposure if there&apos;s a dispute at the end.
        </Note>
      </Step>

      <Step n={3} title="Quote sent — wait for acceptance">
        <p>
          Once sent, the quote appears in the conversation and the buyer
          receives an email notification. The quote status shows{" "}
          <strong>Pending</strong> until they act. You can see all your sent
          quotes under <strong>Orders</strong>.
        </p>
        <Shot
          id="deliver-03-quote-pending"
          route="/dashboard/orders"
          state="quotes.status=pending, sent_at set"
          as="seller"
          caption="A pending quote visible in the seller's Orders view."
        />
      </Step>

      <Step n={4} title="Buyer accepts — first milestone funded">
        <p>
          When the buyer accepts the quote and pays the first milestone into
          escrow, you receive an email and the milestone status updates to{" "}
          <strong>In progress</strong>. The funds are held securely — not in
          your account yet, but committed.
        </p>
        <Shot
          id="deliver-04-milestone-funded"
          route="/dashboard/orders/[orderId]"
          state="milestone 0 allocation=INITIATED, status=in_progress"
          as="seller"
          caption="The first milestone funded and in progress."
        />
        <Note>
          You can see the breakdown of what will be paid out per milestone,
          including the Survex platform fee, on each milestone card.
        </Note>
      </Step>

      <Step n={5} title="Do the work and mark it delivered">
        <p>
          Complete the work for this milestone, then tap{" "}
          <strong>Mark as delivered</strong>. The buyer is notified by email and
          has 24 hours to review. During that window the milestone shows as{" "}
          <strong>Awaiting confirmation</strong>.
        </p>
        <Shot
          id="deliver-05-awaiting-confirmation"
          route="/dashboard/orders/[orderId]"
          state="milestone allocation=PENDING_CONFIRMATION, delivery_confirmed_at set"
          as="seller"
          caption="A milestone marked delivered, awaiting the buyer's confirmation."
        />
        <Note kind="warn">
          Only mark a milestone delivered when the work is genuinely complete.
          Marking prematurely and having the buyer dispute wastes both parties&apos;
          time and can flag your account.
        </Note>
      </Step>

      <Step n={6} title="Funds released — next milestone unlocks">
        <p>
          When the buyer confirms (or 24 hours pass without a dispute), the
          milestone funds are released to your Survex wallet and the next
          milestone becomes payable for the buyer. Repeat steps 5 and 6 for
          each milestone until the job is complete.
        </p>
        <Shot
          id="deliver-06-funds-released"
          route="/dashboard/orders/[orderId]"
          state="milestone 0 FUNDS_RELEASED, milestone 1 CREATED (next up)"
          as="seller"
          caption="First milestone funds released; second milestone now active."
        />
      </Step>

      <Step n={7} title="Job complete — check your wallet">
        <p>
          Once all milestones are released the order is complete. Head to{" "}
          <strong>Finances</strong> to see your earnings, track payouts, and
          withdraw to your bank account.
        </p>
        <Shot
          id="deliver-07-finances"
          route="/dashboard/finances"
          state="seller wallet with funds from completed milestones"
          as="seller"
          caption="The seller's Finances page showing earnings from a completed job."
        />
      </Step>
    </Guide>
  );
}
