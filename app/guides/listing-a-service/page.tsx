// app/guides/listing-a-service/page.tsx
import { Guide, Step, Note, Shot } from "../_components/guide";

export const metadata = {
  title: "Listing a service — Survex",
  description:
    "How to create a service section, add a listing, attach an intake form, and receive your first service enquiry.",
};

export default function ListingAServiceGuide() {
  return (
    <Guide
      eyebrow="For sellers · Services"
      title="Listing a service"
      intro={
        <>
          Services work differently from products — instead of an instant
          purchase, a buyer starts a conversation with you, you agree on the
          scope, and you send a quote. This guide shows you how to set up a
          service listing and, optionally, an intake form so buyers give you the
          right information before the first message.
        </>
      }
    >
      <Step n={1} title="Create a service section">
        <p>
          Go to <strong>Menu</strong> and tap <strong>Add section</strong>.
          Choose <strong>Service</strong> as the type and give the section a
          descriptive name — for example &ldquo;Graphic Design&rdquo; or
          &ldquo;Home Cleaning&rdquo;.
        </p>
        <Shot
          id="svc-01-add-section"
          route="/dashboard/forms"
          state="new section form open, type=service selected"
          as="seller"
          caption="The new section form with Service selected."
        />
      </Step>

      <Step n={2} title="Add a service listing">
        <p>
          Inside the new section, tap <strong>Add listing</strong>. Fill in:
        </p>
        <ul className="list-disc list-inside space-y-1 text-slate-700 text-sm">
          <li>
            <strong>Title</strong> — be specific. &ldquo;Logo design —
            3 concepts&rdquo; is clearer than &ldquo;Design.&rdquo;
          </li>
          <li>
            <strong>Description</strong> — explain what&apos;s included, your
            process, and what the buyer should expect.
          </li>
          <li>
            <strong>Pricing type</strong> — choose Fixed, From, or Hourly
            depending on how you charge. This is a display hint; the final
            price is always set in the quote.
          </li>
          <li>
            <strong>Images</strong> — portfolio shots or examples of past work
            help buyers decide to message you.
          </li>
        </ul>
        <Shot
          id="svc-02-listing-form"
          route="/dashboard/forms"
          state="service listing form, fields filled, pricing_type=from"
          as="seller"
          caption="A service listing form ready to publish."
        />
      </Step>

      <Step n={3} title="Attach an intake form (optional but recommended)">
        <p>
          An intake form lets you collect structured information from buyers
          before the first message — saving back-and-forth. Go to{" "}
          <strong>Forms</strong> in your dashboard, create a form, and link it
          to your service section.
        </p>
        <Shot
          id="svc-03-forms-empty"
          route="/dashboard/forms"
          state="forms page, no forms yet"
          as="seller"
          caption="The Forms page before any intake form has been created."
        />
        <p>
          Add fields that tell you what you need to quote accurately — things
          like project brief, deadline, budget range, or file uploads. Each
          field can be marked required or optional.
        </p>
        <Shot
          id="svc-04-form-builder"
          route="/dashboard/forms"
          state="service_form with 3 service_form_fields, linked to service section"
          as="seller"
          caption="An intake form with three fields attached to a service section."
        />
        <Note>
          When a buyer messages you through a listing with an attached intake
          form, they complete the form first. Their answers are saved to the
          conversation so you always have context when you open the chat.
        </Note>
      </Step>

      <Step n={4} title="Publish the listing">
        <p>
          Toggle <strong>Available</strong> on and save. The listing is now
          live. Buyers can find it in Browse, read your description, and tap{" "}
          <strong>Message provider</strong> to start a conversation.
        </p>
        <Shot
          id="svc-05-listing-live"
          route="/dashboard/menu"
          state="service section with 1 listing, availability=true, form linked"
          as="seller"
          caption="A published service listing in the Menu view."
        />
      </Step>

      <Step n={5} title="Receive your first enquiry">
        <p>
          When a buyer messages you, the conversation appears under{" "}
          <strong>Chats</strong>. You&apos;ll also get an email notification.
          Open the conversation to read their intake form answers and start
          discussing the job — when you&apos;re ready, send them a quote.
        </p>
        <Shot
          id="svc-06-chat-new-enquiry"
          route="/dashboard/chats"
          state="service_conversation with first_customer_message_at set, no quote yet"
          as="seller"
          caption="A new enquiry in the seller's Chats inbox."
        />
        <Note>
          Not sure how to structure a quote? See the{" "}
          <a className="text-primary underline" href="/guides/sending-a-quote">
            sending a quote guide
          </a>
          .
        </Note>
      </Step>
    </Guide>
  );
}
