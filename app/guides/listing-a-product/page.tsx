// app/guides/listing-a-product/page.tsx
import { Guide, Step, Note, Shot } from "../_components/guide";

export const metadata = {
  title: "Listing a product — Survex",
  description:
    "How to create a product section, add listings with pricing and customisations, and manage your product catalogue.",
};

export default function ListingAProductGuide() {
  return (
    <Guide
      eyebrow="For sellers · Products"
      title="Listing a product"
      intro={
        <>
          Products on Survex are items buyers can add to a cart and purchase
          immediately. You organise them into sections — think of a section as a
          shelf — and each listing sits inside one section. This guide walks you
          through creating your first product section and adding a listing to it.
        </>
      }
    >
      <Step n={1} title="Open your menu">
        <p>
          From your dashboard, go to <strong>Menu</strong>. This is where all
          your sections and listings live. If you&apos;re starting fresh it will
          be empty.
        </p>
        <Shot
          id="prod-01-menu-empty"
          route="/dashboard/menu"
          state="business exists, no sections yet"
          as="seller"
          caption="The Menu page before any sections have been added."
        />
      </Step>

      <Step n={2} title="Create a product section">
        <p>
          Tap <strong>Add section</strong> and choose <strong>Product</strong>
          as the type. Give it a name that describes the category — for example
          &ldquo;Skincare&rdquo; or &ldquo;Candles&rdquo;. The section name
          shows on your storefront so buyers can browse by category.
        </p>
        <Shot
          id="prod-02-add-section-form"
          route="/dashboard/forms"
          state="new section form open, type=product selected"
          as="seller"
          caption="The new section form with Product selected."
        />
        <Note>
          Each section can only hold one type — product or service. If you sell
          both, create separate sections for each.
        </Note>
      </Step>

      <Step n={3} title="Add a listing to the section">
        <p>
          With the section created, tap <strong>Add listing</strong> inside it.
          Fill in the listing details:
        </p>
        <ul className="list-disc list-inside space-y-1 text-slate-700 text-sm">
          <li>
            <strong>Title</strong> — what buyers see in search results and on
            your storefront.
          </li>
          <li>
            <strong>Description</strong> — explain what the product is, what&apos;s
            included, and any relevant details.
          </li>
          <li>
            <strong>Price</strong> — the base price in ZAR. This is what buyers
            pay before any customisation adjustments.
          </li>
          <li>
            <strong>Images</strong> — upload at least one clear photo. The first
            image is the thumbnail shown in search results.
          </li>
        </ul>
        <Shot
          id="prod-03-listing-form"
          route="/dashboard/forms"
          state="product listing form open, fields partially filled"
          as="seller"
          caption="The listing form for a new product."
        />
      </Step>

      <Step n={4} title="Add customisation options (optional)">
        <p>
          If your product comes in variations — sizes, colours, add-ons — use
          the <strong>Customisations</strong> section. Create a group (e.g.
          &ldquo;Size&rdquo;) and add options within it. Each option can carry a
          price adjustment: positive to add cost, negative to reduce it.
        </p>
        <Shot
          id="prod-04-customisations"
          route="/dashboard/forms"
          state="product listing form, customisation_groups with 2 options filled"
          as="seller"
          caption="A customisation group with size options and price adjustments."
        />
        <Note>
          Price adjustments are added on top of the base price at checkout, and
          re-validated server-side — so what the buyer pays always reflects the
          current listing price, even if they left items in their cart for a while.
        </Note>
      </Step>

      <Step n={5} title="Publish and check your storefront">
        <p>
          Toggle <strong>Available</strong> on and save. The listing is now live
          and searchable. Head to <strong>Menu</strong> to see it in your
          section, or open your storefront link to see how buyers see it.
        </p>
        <Shot
          id="prod-05-menu-with-listing"
          route="/dashboard/menu"
          state="business_section type=product with 1 listing, availability=true"
          as="seller"
          caption="The Menu page showing a published product listing."
        />
      </Step>

      <Step n={6} title="Manage your catalogue">
        <p>
          You can edit, reorder, or toggle availability on any listing at any
          time from <strong>Menu</strong>. Turning a listing off hides it from
          buyers but keeps all its details intact so you can re-enable it later.
        </p>
        <Shot
          id="prod-06-menu-manage"
          route="/dashboard/menu"
          state="multiple listings, one availability=false"
          as="seller"
          caption="Managing listings — one is toggled off."
        />
      </Step>
    </Guide>
  );
}
