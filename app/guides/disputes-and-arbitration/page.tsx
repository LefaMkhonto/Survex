// app/guides/disputes-and-arbitration/page.tsx
import { Guide, Step, Note, Shot } from "../_components/guide";

export const metadata = {
  title: "Disputes & arbitration — Survex",
  description:
    "What to do when something goes wrong — how to raise a dispute, what the seller can do to resolve it, and how arbitration works if you can't agree.",
};

export default function DisputesAndArbitrationGuide() {
  return (
    <Guide
      eyebrow="For buyers & sellers · Disputes"
      title="Disputes & arbitration"
      intro={
        <>
          If something goes wrong with an order or a service milestone, you can
          raise a dispute before funds are released. This pauses the payment
          clock and gives both parties a structured way to resolve the issue.
          Most disputes are resolved directly between buyer and seller — but if
          you can&apos;t agree, Survex&apos;s arbitration process steps in.
        </>
      }
    >
      <Step n={1} title="When can you raise a dispute?">
        <p>
          You can raise a dispute any time a milestone or product delivery is in
          the <strong>Awaiting confirmation</strong> window — the 24-hour period
          after the seller marks work delivered. Once you confirm a delivery,
          funds release and cannot be reversed, so dispute <em>before</em>{" "}
          confirming if something isn&apos;t right.
        </p>
        <Shot
          id="disp-01-dispute-trigger"
          route="/customer-dashboard/orders/[orderId]"
          state="escrow PENDING_CONFIRMATION, Dispute button visible"
          as="buyer"
          caption="The Dispute button is available during the 24-hour review window."
        />
      </Step>

      <Step n={2} title="Raise a dispute (buyer)">
        <p>
          Tap <strong>Dispute</strong> and describe what the issue is — be
          specific about what was promised versus what was delivered. Your
          message is sent to the seller and the milestone moves into{" "}
          <strong>Disputed</strong> status. Funds remain in escrow while the
          dispute is open.
        </p>
        <Shot
          id="disp-02-disputed-buyer"
          route="/customer-dashboard/orders/[orderId]"
          state="escrow DISPUTED, dispute_count=1, dispute_comment in escrow_transaction_messages"
          as="buyer"
          caption="A milestone in Disputed status from the buyer's view."
        />
        <Note>
          The seller receives an email notification immediately. Funds are
          frozen — neither side can release or cancel them until the dispute is
          resolved or escalated to arbitration.
        </Note>
      </Step>

      <Step n={3} title="Respond to the dispute (seller)">
        <p>
          As a seller, you&apos;ll receive an email when a dispute is raised.
          Open the order in your dashboard to read the buyer&apos;s concern and
          respond. You can offer to redo the work, provide evidence that the
          deliverable meets the agreed scope, or propose a partial refund
          through a revised milestone amount.
        </p>
        <Shot
          id="disp-03-disputed-seller"
          route="/dashboard/orders/[orderId]"
          state="escrow DISPUTED, seller sees dispute_comment + response input"
          as="seller"
          caption="The disputed milestone from the seller's dashboard."
        />
        <Note kind="warn">
          Ignoring a dispute is the worst outcome for a seller — if the dispute
          escalates to arbitration and you haven&apos;t responded, the decision
          is more likely to favour the buyer. Respond promptly and constructively.
        </Note>
      </Step>

      <Step n={4} title="Resolve directly — or escalate">
        <p>
          If you reach an agreement in chat, either party can accept or decline
          the disputed delivery. Accepting releases funds normally; declining
          keeps them frozen and moves the dispute toward arbitration. If neither
          party resolves within the dispute window, Survex steps in.
        </p>
        <Shot
          id="disp-04-funds-frozen"
          route="/customer-dashboard/orders/[orderId]"
          state="escrow FUNDS_FROZEN_FOR_DISPUTE, arbitration_at set"
          as="buyer"
          caption="Funds frozen pending arbitration after the dispute window passed."
        />
      </Step>

      <Step n={5} title="Arbitration — submitting evidence">
        <p>
          When a dispute escalates to arbitration, both parties are invited to
          submit evidence. You&apos;ll receive an email with a deadline — usually
          48 hours. Evidence can include screenshots, files, chat transcripts, or
          any documentation that shows what was agreed and what was delivered.
        </p>
        <Shot
          id="disp-05-evidence-upload"
          route="/customer-dashboard/orders/[orderId]"
          state="arbitration_evidence table, both submitter_roles present, consent_requests pending"
          as="buyer"
          caption="The evidence submission panel during arbitration."
        />
        <Shot
          id="disp-06-evidence-seller"
          route="/dashboard/orders/[orderId]"
          state="arbitration_evidence upload, seller submitter_role"
          as="seller"
          caption="The same evidence panel from the seller's side."
        />
        <Note>
          Arbitration consent must be given by both parties before the process
          begins. The consent request expires after 24 hours — if either party
          doesn&apos;t consent, Survex support handles the case directly.
        </Note>
      </Step>

      <Step n={6} title="Arbitration decision">
        <p>
          Once evidence is reviewed, Survex issues a binding decision. The
          outcome will be one of: funds released to the seller, funds refunded
          to the buyer, or a split. Both parties are notified by email and the
          decision is logged on the order.
        </p>
        <Shot
          id="disp-07-decision"
          route="/customer-dashboard/orders/[orderId]"
          state="arbitration_decisions row present, decision logged on order"
          as="buyer"
          caption="A completed arbitration showing the decision on the order."
        />
        <Note kind="warn">
          Arbitration decisions are final. If you believe there has been an
          error, contact Survex support within 7 days of the decision with new
          evidence — routine appeals without new evidence are not accepted.
        </Note>
      </Step>

      <Step n={7} title="Avoiding disputes in the first place">
        <p>
          Most disputes come from scope misalignment. A few habits that
          dramatically reduce them:
        </p>
        <ul className="list-disc list-inside space-y-1 text-slate-700 text-sm">
          <li>
            <strong>Sellers:</strong> be specific in quotes — name exactly what
            each milestone delivers and what&apos;s excluded.
          </li>
          <li>
            <strong>Buyers:</strong> read the quote before accepting and ask
            questions in chat if anything is unclear.
          </li>
          <li>
            <strong>Both:</strong> use chat to confirm changes to scope rather
            than agreeing verbally — the chat record is part of the dispute
            evidence.
          </li>
        </ul>
      </Step>
    </Guide>
  );
}
