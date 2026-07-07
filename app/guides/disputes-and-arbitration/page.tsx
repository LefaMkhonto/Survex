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
          The seller receives an email notification immediately and has{" "}
          <strong>24 hours</strong> to respond. Funds stay frozen in escrow —
          neither side can release or cancel them while the dispute is open.
          Each dispute you raise counts toward a running total for this order
          or milestone: on the <strong>third dispute</strong>, the case moves
          straight into Survex&apos;s internal review (see step 4), no matter
          what the seller does next.
        </Note>
      </Step>

      <Step n={3} title="Respond to the dispute (seller)">
        <p>
          As a seller, you&apos;ll receive an email when a dispute is raised
          and have <strong>24 hours</strong> to act. You can:
        </p>
        <ul className="list-disc list-inside space-y-1 text-slate-700 text-sm">
          <li>
            <strong>Acknowledge and redo the work</strong> — the order/milestone
            goes back to in-progress, and once you re-mark it delivered the
            buyer reviews it again.
          </li>
          <li>
            <strong>Refund the buyer</strong> — this cancels the transaction
            and returns the full amount from escrow.
          </li>
          <li>
            <strong>Escalate straight to Survex</strong> — if you and the buyer
            are at an impasse, either of you can skip ahead to internal review
            without waiting for a third dispute.
          </li>
        </ul>
        <Shot
          id="disp-03-disputed-seller"
          route="/dashboard/orders/[orderId]"
          state="escrow DISPUTED, seller sees dispute_comment + response input"
          as="seller"
          caption="The disputed milestone from the seller's dashboard."
        />
        <Note kind="warn">
          If you don&apos;t respond within 24 hours, the system automatically
          cancels the transaction and refunds the buyer in full — there is no
          admin step in between. Ignoring a dispute is the worst outcome for a
          seller.
        </Note>
      </Step>

      <Step n={4} title="Resolve directly — or move to internal review">
        <p>
          If the seller redoes the work, the buyer reviews it again and can
          accept (releasing funds normally) or dispute once more. Two things
          can end this back-and-forth and move the case into{" "}
          <strong>Survex&apos;s internal review</strong>, before TradeSafe is
          ever involved:
        </p>
        <ul className="list-disc list-inside space-y-1 text-slate-700 text-sm">
          <li>The same order/milestone reaches its <strong>third dispute</strong>.</li>
          <li>Either the buyer or seller chooses to escalate directly during an open dispute.</li>
        </ul>
        <p>
          Either way, funds freeze in escrow and the case opens for Survex
          review — this is handled entirely by the Survex team first, and does{" "}
          <strong>not</strong> hand anything to TradeSafe at this point.
        </p>
        <Shot
          id="disp-04-funds-frozen"
          route="/customer-dashboard/orders/[orderId]"
          state="escrow FUNDS_FROZEN_FOR_DISPUTE, arbitration_at set"
          as="buyer"
          caption="Funds frozen pending Survex's internal review after the third dispute."
        />
      </Step>

      <Step n={5} title="Internal review — submitting evidence">
        <p>
          Once a case is frozen for internal review, both parties are invited
          to submit evidence — screenshots, files, chat transcripts, or any
          documentation that shows what was agreed and what was delivered.
          There&apos;s no fixed submission deadline; submit as soon as you can,
          since the Survex team reviews and proposes a resolution once it has
          enough information from both sides.
        </p>
        <Shot
          id="disp-05-evidence-upload"
          route="/customer-dashboard/orders/[orderId]"
          state="arbitration_evidence table, both submitter_roles present, consent_requests pending"
          as="buyer"
          caption="The evidence submission panel during internal review."
        />
        <Shot
          id="disp-06-evidence-seller"
          route="/dashboard/orders/[orderId]"
          state="arbitration_evidence upload, seller submitter_role"
          as="seller"
          caption="The same evidence panel from the seller's side."
        />
        <Note>
          After reviewing, Survex proposes a resolution — a full refund to the
          buyer or a full release to the seller — and asks both parties to
          consent. You&apos;ll have <strong>24 hours</strong> to consent or
          reject.
        </Note>
      </Step>

      <Step n={6} title="Resolution — internal decision or TradeSafe escalation">
        <p>
          What happens next depends on how both parties respond to Survex&apos;s
          proposed resolution:
        </p>
        <ul className="list-disc list-inside space-y-1 text-slate-700 text-sm">
          <li>
            <strong>Both parties consent</strong> — the proposed outcome is
            executed immediately: funds are either released to the seller or
            refunded to the buyer in full.
          </li>
          <li>
            <strong>Either party rejects</strong> — the case is handed to{" "}
            <strong>TradeSafe&apos;s own arbitration team</strong>, whose
            decision is final and outside Survex&apos;s control.
          </li>
        </ul>
        <p>
          Both parties are notified by email and the outcome is logged on the
          order.
        </p>
        <Shot
          id="disp-07-decision"
          route="/customer-dashboard/orders/[orderId]"
          state="arbitration_decisions row present, decision logged on order"
          as="buyer"
          caption="A completed dispute showing the decision on the order."
        />
        <Note kind="warn">
          Decisions reached this way are final. If you believe there has been
          an error, contact Survex support with new evidence — routine appeals
          without new evidence are not accepted.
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
