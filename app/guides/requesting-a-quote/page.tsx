// app/guides/requesting-a-quote/page.tsx
import { Guide, Step, Note, Shot } from "../_components/guide";

export const metadata = {
  title: "Requesting a quote & paying by milestone — Survex",
  description:
    "How to message a service provider, accept their quote, and pay safely in stages with escrow protection.",
};

export default function RequestingAQuoteGuide() {
  return (
    <Guide
      eyebrow="For buyers · Services"
      title="Requesting a quote & paying by milestone"
      intro={
        <>
          Services on Survex aren&apos;t added to a cart — you discuss the work
          with the provider, they send you a quote, and you pay in stages. Each
          stage (a &ldquo;milestone&rdquo;) is held in escrow until you confirm
          the work is done, so your money is protected the whole way through.
        </>
      }
    >
      <Step n={1} title="Find a service and start a conversation">
        <p>
          Open a service listing from Browse and tap{" "}
          <strong>Message provider</strong>. If the provider uses an intake
          form, you&apos;ll fill in a few details first so they understand what
          you need before quoting.
        </p>
        <Shot
          id="quote-01-listing"
          route="/browse/[listingId]"
          state="public service listing, availability=true"
          as="public"
          caption="A service listing with the Message provider button."
        />
        <Shot
          id="quote-02-intake-form"
          route="/browse/[listingId] (intake form modal)"
          state="listing's section has an active service_form"
          as="buyer"
          caption="The provider's intake form, shown before the first message."
        />
      </Step>

      <Step n={2} title="Discuss the job in chat">
        <p>
          Your conversation lives under <strong>Chats</strong>. Describe what
          you need, share any details, and agree on scope. The provider gets an
          email each time you send a message, and you get one back — so nobody
          has to sit watching the screen.
        </p>
        <Shot
          id="quote-03-chat-thread"
          route="/customer-dashboard/chats/[conversationId]"
          state="conversation with several service_messages, no quote yet"
          as="buyer"
          caption="An active conversation before a quote has been sent."
        />
      </Step>

      <Step n={3} title="Review the quote">
        <p>
          When the provider sends a quote, it appears in the conversation and
          under <strong>Quotes</strong>. A quote breaks the job into line items
          and splits the total into milestones — each milestone is a separate
          payment you make only when that stage is ready to begin.
        </p>
        <Shot
          id="quote-04-quote-pending"
          route="/customer-dashboard/quotes/[quoteId]"
          state="quotes.status='pending' with line items + milestones"
          as="buyer"
          caption="A pending quote showing line items and the milestone breakdown."
        />
        <Note>
          Behind the scenes, nothing is charged yet. A quote is just a proposal
          until you accept it.
        </Note>
      </Step>

      <Step n={4} title="Accept the quote">
        <p>
          Tap <strong>Accept</strong>. This locks in the price and milestones —
          both you and the provider get an emailed summary. Declining instead
          lets the provider send a revised quote in the same conversation.
        </p>
        <Shot
          id="quote-05-quote-accepted"
          route="/customer-dashboard/quotes/[quoteId]"
          state="quotes.status='accepted', allocations created (state='CREATED')"
          as="buyer"
          caption="An accepted quote — the first milestone is now ready to pay."
        />
      </Step>

      <Step n={5} title="Pay the first milestone into escrow">
        <p>
          Only the first milestone can be paid to start; the rest unlock in
          order as each one finishes. Tap <strong>Pay milestone</strong> and
          you&apos;ll be taken to TradeSafe&apos;s secure checkout to pay. Your
          money goes into escrow — it is <em>not</em> sent to the provider yet.
        </p>
        <Shot
          id="quote-06-milestone-pay"
          route="/customer-dashboard/quotes/[quoteId]"
          state="milestone sequence_number=0, allocation state='CREATED', Pay enabled"
          as="buyer"
          caption="The first milestone ready to pay; later milestones locked."
        />
        <Note kind="warn">
          The actual payment page is hosted by TradeSafe, not Survex, so that
          screen is captured manually — everything before and after it is
          captured automatically.
        </Note>
      </Step>

      <Step n={6} title="The provider starts the work">
        <p>
          Once your payment clears, the milestone moves to{" "}
          <strong>in progress</strong> and the provider is notified to begin.
          You&apos;ll see the live status on the quote.
        </p>
        <Shot
          id="quote-07-in-progress"
          route="/customer-dashboard/quotes/[quoteId]"
          state="allocation state='INITIATED', milestone status='in_progress'"
          as="buyer"
          caption="A milestone in progress, funds safely held in escrow."
        />
      </Step>

      <Step n={7} title="Confirm delivery — or raise a concern">
        <p>
          When the provider marks the milestone delivered, you have{" "}
          <strong>24 hours</strong> to review it. Tap{" "}
          <strong>Accept delivery</strong> to release that milestone&apos;s
          funds to the provider, or <strong>Dispute</strong> if something
          isn&apos;t right. If you do nothing within 24 hours, it accepts
          automatically.
        </p>
        <Shot
          id="quote-08-pending-confirmation"
          route="/customer-dashboard/quotes/[quoteId]"
          state="allocation state='PENDING_CONFIRMATION', Accept/Dispute visible"
          as="buyer"
          caption="The review window: accept the work or raise a dispute."
        />
        <Note>
          Not happy with the result? See the{" "}
          <a className="underline" href="/guides/disputes-and-arbitration">
            disputes &amp; arbitration guide
          </a>{" "}
          — disputes are free and the provider gets a chance to put things right.
        </Note>
      </Step>

      <Step n={8} title="Funds release and the next milestone unlocks">
        <p>
          Accepting releases that milestone&apos;s payment to the provider and
          unlocks the next one to pay. When the final milestone is accepted, the
          job is complete. You can review the provider afterwards.
        </p>
        <Shot
          id="quote-09-funds-released"
          route="/customer-dashboard/quotes/[quoteId]"
          state="milestone 0 FUNDS_RELEASED + milestone 1 now payable"
          as="buyer"
          caption="One milestone released; the next is unlocked."
        />
        <Shot
          id="quote-10-finances"
          route="/customer-dashboard/finances"
          state="buyer wallet with at least one completed milestone payment"
          as="buyer"
          caption="Your payment history under Finances."
        />
      </Step>
    </Guide>
  );
}
