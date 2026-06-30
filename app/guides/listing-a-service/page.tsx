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
          service listing. Every service section requires an intake form so
          buyers always give you the right information before the first message.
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

      <Step n={3} title="Create an intake form for the section">
        <p>
          <strong>This step is required.</strong> Every service section must
          have an intake form. When you add a service listing, the form builder
          appears at the top of the listing form — you must save the intake form
          before the listing can be created.
        </p>
        <p>
          Give the form a title and add at least one field. Good questions
          to include:
        </p>
        <ul className="list-disc list-inside space-y-1 text-slate-700 text-sm">
          <li>Project brief or description</li>
          <li>Deadline or preferred start date</li>
          <li>Budget range</li>
          <li>Any specific requirements or file references</li>
        </ul>
        <Shot
          id="svc-03-inline-form-builder"
          route="/dashboard/menu"
          state="service listing form open, intake form panel at top, 2 fields added"
          as="seller"
          caption="The required intake form panel shown at the top of the service listing form."
        />
        <p>
          Click <strong>Save Intake Form</strong> first. The form turns green
          and unlocks the rest of the listing form. You can always edit the
          form later from{" "}
          <a className="text-primary underline" href="/dashboard/forms">
            Forms
          </a>{" "}
          in your dashboard.
        </p>
        <Note>
          When a buyer messages you, they complete this form before the first
          message. Their answers are pinned to the conversation so you always
          have context when you open the chat.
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
