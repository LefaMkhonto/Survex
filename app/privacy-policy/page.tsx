import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import MarketingNav from "@/components/common/MarketingNav";

export const metadata: Metadata = {
  title: "Privacy Policy — Survex",
  description:
    "How Survex collects, uses, and protects your personal information in compliance with POPIA.",
};

const LAST_UPDATED = "June 2026";
const CONTACT_EMAIL = "admin@survex.co.za";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-white">
      <MarketingNav />

      {/* Hero */}
      <section
        style={{ backgroundColor: "#0f1729" }}
        className="py-16 sm:py-20"
      >
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-sm font-semibold text-blue-400 uppercase tracking-widest mb-3">
            Legal
          </p>
          <h1 className="font-sans text-4xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight mb-4">
            Privacy Policy
          </h1>
          <p className="text-slate-400 text-base">
            Last updated: {LAST_UPDATED}
          </p>
        </div>
      </section>

      {/* Content */}
      <section className="py-16 sm:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">

          {/* Intro */}
          <div className="rounded-2xl border border-blue-100 bg-blue-50 p-6">
            <p className="text-slate-700 leading-relaxed">
              Survex (Pty) Ltd (&ldquo;Survex&rdquo;, &ldquo;we&rdquo;,
              &ldquo;us&rdquo;, &ldquo;our&rdquo;) is committed to protecting
              your personal information. This Privacy Policy explains what
              information we collect, why we collect it, how we use it, and what
              rights you have under the{" "}
              <strong>
                Protection of Personal Information Act, 2013 (POPIA)
              </strong>{" "}
              of South Africa.
            </p>
            <p className="text-slate-700 leading-relaxed mt-3">
              By using the Survex platform — whether as a business owner
              (seller) or a customer (buyer) — you agree to the collection and
              use of information described in this policy. If you do not agree,
              please do not use the platform.
            </p>
          </div>

          <PolicySection number="1" title="Who we are">
            <p>
              Survex is a South African online marketplace that connects small
              and medium-sized businesses with customers. Businesses can list
              products and services; customers can browse, buy, and communicate
              with sellers. All payments are processed and held in escrow by
              TradeSafe, a licensed independent third-party escrow provider —
              Survex does not hold or process funds directly.
            </p>
            <InfoRow label="Platform name" value="Survex" />
            <InfoRow label="Country of operation" value="South Africa" />
            <InfoRow label="Data queries" value={CONTACT_EMAIL} isEmail />
          </PolicySection>

          <PolicySection number="2" title="What personal information we collect">
            <p>
              The information we collect depends on how you use the platform. We
              collect the minimum necessary to provide the service.
            </p>

            <DataCategory
              title="Account information (all users)"
              items={[
                "Full name and surname",
                "Email address",
                "Phone number",
                "Date of birth",
                "Gender",
                "Ethnicity (voluntary — used only for aggregate analytics, never sold or shared)",
                "Employment status",
                "Physical address (street, city/town, province, postal code)",
              ]}
            />

            <DataCategory
              title="Business profile (sellers only)"
              items={[
                "Business name and description",
                "Business category",
                "Business logo and header image",
                "Business location (city, suburb, province)",
                "Website URL (if provided)",
                "Delivery preferences and pricing",
                "Product and service listings (titles, descriptions, prices, images)",
              ]}
            />

            <DataCategory
              title="Transaction data (buyers and sellers)"
              items={[
                "Delivery address at time of order (street, city, town, province, postal code)",
                "Order amounts and item details",
                "Order status and timestamps",
                "Courier and tracking information (when provided by the seller)",
                "TradeSafe escrow transaction IDs (reference numbers, not financial credentials)",
              ]}
            />

            <DataCategory
              title="Service conversations and quotes"
              items={[
                "Messages exchanged between buyers and sellers in service conversations",
                "Quote line items, amounts, and accepted/declined status",
                "Service milestone descriptions and dates",
                "Service intake form responses submitted by customers",
              ]}
            />

            <DataCategory
              title="Reviews"
              items={[
                "Star rating (1–5)",
                "Review text submitted by customers after order completion",
              ]}
            />

            <DataCategory
              title="Usage and analytics data"
              items={[
                "Listing view counts (how many times each listing was viewed)",
                "Business performance metrics derived from your own transactions (revenue, order counts)",
                "These analytics are visible only to the relevant business owner — they are not sold or shared",
              ]}
            />

            <DataCategory
              title="Technical data"
              items={[
                "Encrypted session tokens (stored in cookies — see our Cookie Policy)",
                "IP address and browser information collected by our hosting provider (DigitalOcean / Supabase) for security and infrastructure purposes",
              ]}
            />
          </PolicySection>

          <PolicySection number="3" title="How we collect your information">
            <p>We collect information in the following ways:</p>
            <ul className="space-y-2 text-slate-600">
              {[
                { how: "Directly from you", when: "when you register, complete onboarding, place an order, send a message, submit a review, or build a listing" },
                { how: "Automatically", when: "when you browse the platform (listing view counts, session cookies)" },
                { how: "From Supabase (our auth provider)", when: "when you sign up or sign in — Supabase manages email verification and session tokens on our behalf" },
                { how: "From TradeSafe (our escrow partner)", when: "transaction reference numbers and allocation status updates when payments are processed" },
                { how: "From Peach Payments (our payment gateway)", when: "a payment success or failure notification — Peach Payments processes card details on their own secure platform; Survex never sees or stores your card number, CVV, or full banking details" },
              ].map(({ how, when }) => (
                <li key={how} className="flex items-start gap-3">
                  <span className="text-blue-500 mt-0.5 shrink-0 font-bold">→</span>
                  <span>
                    <strong className="text-slate-800">{how}</strong> — {when}.
                  </span>
                </li>
              ))}
            </ul>
          </PolicySection>

          <PolicySection number="4" title="Why we use your information (lawful basis)">
            <p>
              Under POPIA, we must have a lawful basis for processing your
              personal information. We rely on the following:
            </p>

            <div className="overflow-x-auto rounded-xl border border-slate-200 my-4">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="text-left px-4 py-3 font-semibold text-slate-700">Purpose</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-700">Lawful basis</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    ["Creating and managing your account", "Contract — necessary to provide the service"],
                    ["Authenticating your identity on each visit", "Contract — strictly necessary"],
                    ["Processing product and service transactions through escrow", "Contract — core platform function"],
                    ["Enabling communication between buyers and sellers", "Contract — core platform function"],
                    ["Sending transactional emails (order updates, dispute notices, welcome email)", "Contract / Legitimate interest"],
                    ["Displaying business analytics to the business owner", "Legitimate interest — business owners need visibility of their own data"],
                    ["Aggregating demographic data for platform insights", "Legitimate interest — kept anonymous; never tied to individual profiles in external reporting"],
                    ["Fraud prevention and security", "Legitimate interest"],
                    ["Legal compliance", "Legal obligation"],
                  ].map(([purpose, basis]) => (
                    <tr key={purpose}>
                      <td className="px-4 py-3 text-slate-600">{purpose}</td>
                      <td className="px-4 py-3 text-slate-600">{basis}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PolicySection>

          <PolicySection number="5" title="Who we share your information with">
            <p>
              We do not sell your personal information. We share it only with
              the following third-party service providers, and only to the extent
              necessary to deliver the platform:
            </p>

            <div className="space-y-4 mt-4">
              {[
                {
                  name: "Supabase",
                  role: "Authentication and database hosting",
                  data: "User credentials, session tokens, all platform data stored in our PostgreSQL database",
                  location: "EU / US (data region selectable per project)",
                  link: "https://supabase.com/privacy",
                },
                {
                  name: "TradeSafe",
                  role: "Escrow and payment holding",
                  data: "User identity token (name, ID number or passport, bank account for payouts), transaction amounts and allocation IDs. TradeSafe is a registered Financial Service Provider in South Africa (FSP 44816).",
                  location: "South Africa",
                  link: "https://tradesafe.co.za/privacy",
                },
                {
                  name: "Peach Payments",
                  role: "Payment gateway (card processing)",
                  data: "Order amount and reference number. Card details are entered directly on Peach Payments' PCI-DSS certified pages — Survex never sees or stores card numbers.",
                  location: "South Africa",
                  link: "https://www.peachpayments.com/legal/privacy-policy",
                },
                {
                  name: "Resend",
                  role: "Transactional email delivery",
                  data: "Your email address and the content of transactional emails (welcome email, order status updates, dispute notifications). No marketing emails are sent.",
                  location: "US",
                  link: "https://resend.com/legal/privacy-policy",
                },
                {
                  name: "DigitalOcean",
                  role: "Platform hosting and infrastructure",
                  data: "Request logs including IP addresses, processed transiently for routing and security. No personal data is stored by DigitalOcean beyond standard access logs.",
                  location: "Global (data centre regions selectable)",
                  link: "https://www.digitalocean.com/legal/privacy-policy",
                },
              ].map((provider) => (
                <div
                  key={provider.name}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                    <h4 className="font-semibold text-slate-900">{provider.name}</h4>
                    <span className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                      {provider.role}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 mb-1">
                    <strong>Data shared:</strong> {provider.data}
                  </p>
                  <p className="text-sm text-slate-600 mb-1">
                    <strong>Location:</strong> {provider.location}
                  </p>
                </div>
              ))}
            </div>

            <p className="mt-4">
              We may also disclose information where required by South African
              law or a court order, or to protect the rights and safety of our
              users and the platform.
            </p>
          </PolicySection>

          <PolicySection number="6" title="Buyer and seller data visible to each other">
            <p>
              Survex facilitates transactions between buyers and sellers. As
              part of normal platform operation, some personal information is
              intentionally visible to the other party in a transaction:
            </p>
            <ul className="space-y-2 text-slate-600 list-disc list-inside">
              <li>
                <strong>Sellers see:</strong> the buyer&apos;s delivery address
                (for product orders), messages sent in conversations, and intake
                form responses. Sellers do not see the buyer&apos;s email address,
                phone number, or demographic information.
              </li>
              <li>
                <strong>Buyers see:</strong> the seller&apos;s business name,
                description, location, and listing details. Buyers do not see
                the seller&apos;s personal profile details beyond what is publicly
                shown on their business page.
              </li>
            </ul>
            <p>
              By placing an order or initiating a service conversation, you
              consent to the minimum necessary information being shared with the
              other party to fulfil the transaction.
            </p>
          </PolicySection>

          <PolicySection number="7" title="How we protect your information">
            <ul className="space-y-2 text-slate-600">
              {[
                "All data is transmitted over HTTPS (TLS encryption).",
                "Authentication sessions are stored in HttpOnly, Secure, SameSite=Lax cookies — they cannot be accessed by JavaScript and are not transmitted to other domains.",
                "Database access is restricted to the Survex application layer — no direct public access to the database.",
                "Images are stored in private Supabase Storage buckets with access policies; they are not publicly listable.",
                "Card payment details are never processed or stored by Survex — all card data is handled by Peach Payments on their PCI-DSS certified infrastructure.",
                "TradeSafe identity tokens are encrypted and stored per user — they are used only to interact with TradeSafe's API on your behalf.",
                "We do not store passwords — Supabase manages authentication using industry-standard hashing.",
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span className="text-emerald-500 mt-0.5 shrink-0">✓</span>
                  {item}
                </li>
              ))}
            </ul>
          </PolicySection>

          <PolicySection number="8" title="How long we keep your information">
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="text-left px-4 py-3 font-semibold text-slate-700">Data type</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-700">Retention period</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    ["Account and profile data", "For as long as your account is active. Deleted within 30 days of account deletion request."],
                    ["Order and transaction records", "7 years from the transaction date (required for financial record-keeping under South African law)."],
                    ["Service conversation messages", "For as long as the associated service engagement is active, then 2 years after completion."],
                    ["Reviews", "Retained indefinitely as they are public-facing and part of the business record."],
                    ["Session cookies", "Up to 7 days, refreshed on activity. Cleared immediately on sign-out."],
                    ["Analytics / listing view counts", "Aggregated counts retained indefinitely; no individual-level view history is stored."],
                    ["Dispute evidence", "7 years from the dispute resolution date."],
                  ].map(([type, retention]) => (
                    <tr key={type}>
                      <td className="px-4 py-3 text-slate-700 font-medium align-top">{type}</td>
                      <td className="px-4 py-3 text-slate-600 align-top">{retention}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PolicySection>

          <PolicySection number="9" title="Your rights under POPIA">
            <p>
              The Protection of Personal Information Act gives you the following
              rights regarding your personal information. You may exercise any of
              these rights by contacting us at{" "}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="text-blue-600 hover:text-blue-700 underline underline-offset-2"
              >
                {CONTACT_EMAIL}
              </a>
              .
            </p>

            <div className="grid sm:grid-cols-2 gap-3 mt-4">
              {[
                {
                  right: "Right of access",
                  detail: "Request a copy of the personal information Survex holds about you.",
                },
                {
                  right: "Right to correction",
                  detail: "Ask us to correct inaccurate or incomplete personal information.",
                },
                {
                  right: "Right to deletion",
                  detail: "Request that your account and personal data be deleted, subject to legal retention obligations.",
                },
                {
                  right: "Right to object",
                  detail: "Object to processing based on legitimate interest where your situation warrants it.",
                },
                {
                  right: "Right to restrict processing",
                  detail: "Ask us to limit how we use your data in certain circumstances.",
                },
                {
                  right: "Right to data portability",
                  detail: "Request a copy of your data in a structured, machine-readable format.",
                },
                {
                  right: "Right to lodge a complaint",
                  detail: "If you believe we have violated POPIA, you may lodge a complaint with the Information Regulator of South Africa.",
                },
                {
                  right: "Right to withdraw consent",
                  detail: "Where processing is based on consent, you may withdraw it at any time (this does not affect lawfulness of prior processing).",
                },
              ].map(({ right, detail }) => (
                <div
                  key={right}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <h4 className="font-semibold text-slate-900 text-sm mb-1">{right}</h4>
                  <p className="text-sm text-slate-600 leading-relaxed">{detail}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm text-amber-800">
                <strong>Information Regulator of South Africa</strong>
                <br />
                Website:{" "}
                <span className="underline">www.inforegulator.org.za</span>
                <br />
                Email: inforeg@justice.gov.za
                <br />
                Address: JD House, 27 Stiemens Street, Braamfontein, Johannesburg, 2001
              </p>
            </div>
          </PolicySection>

          <PolicySection number="10" title="Children's privacy">
            <p>
              Survex is not directed at children under the age of 18. We do not
              knowingly collect personal information from anyone under 18. If you
              are a parent or guardian and believe your child has provided us
              with personal information, please contact us immediately at{" "}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="text-blue-600 hover:text-blue-700 underline underline-offset-2"
              >
                {CONTACT_EMAIL}
              </a>{" "}
              and we will delete the information promptly.
            </p>
          </PolicySection>

          <PolicySection number="11" title="Cookies">
            <p>
              Survex uses only strictly necessary cookies. We do not use
              advertising or tracking cookies. For full details, please read our{" "}
              <Link
                href="/cookie-policy"
                className="text-blue-600 hover:text-blue-700 underline underline-offset-2"
              >
                Cookie Policy
              </Link>
              .
            </p>
          </PolicySection>

          <PolicySection number="12" title="Cross-border data transfers">
            <p>
              Survex primarily operates within South Africa, but some of our
              service providers (see Section 5) are based outside South Africa,
              including in the European Union and United States. Where data is
              transferred internationally, we ensure appropriate safeguards are
              in place, including reliance on providers who are compliant with
              internationally recognised privacy frameworks (GDPR, SOC 2, ISO
              27001).
            </p>
          </PolicySection>

          <PolicySection number="13" title="Changes to this policy">
            <p>
              We may update this Privacy Policy from time to time as the
              platform evolves. When we make material changes, we will update
              the &ldquo;Last updated&rdquo; date at the top of this page. For
              significant changes that affect how your data is processed, we will
              notify you by email. Continued use of Survex after a policy update
              constitutes acceptance of the revised terms.
            </p>
          </PolicySection>

          <PolicySection number="14" title="Contact us">
            <p>
              For any privacy-related questions, data access requests, or
              complaints, please contact us:
            </p>
            <div className="rounded-xl border border-slate-200 p-5 mt-3 space-y-1 text-slate-700">
              <p>
                <strong>Survex (Pty) Ltd</strong>
              </p>
              <p>
                Email:{" "}
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="text-blue-600 hover:text-blue-700 underline underline-offset-2"
                >
                  {CONTACT_EMAIL}
                </a>
              </p>
              <p>Country: South Africa</p>
            </div>
            <p className="text-sm text-slate-500 mt-3">
              We aim to respond to all privacy requests within 30 days, in line
              with POPIA&apos;s requirements.
            </p>
          </PolicySection>

        </div>
      </section>

      {/* Footer */}
      <PolicyFooter />
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function PolicySection({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="font-sans text-xl font-bold text-slate-900 mb-5 flex items-center gap-3">
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-blue-50 text-blue-600 text-xs font-bold shrink-0">
          {number}
        </span>
        {title}
      </h2>
      <div className="space-y-4 text-slate-600 leading-relaxed">{children}</div>
    </section>
  );
}

function DataCategory({
  title,
  items,
}: {
  title: string;
  items: string[];
}) {
  return (
    <div className="rounded-xl border border-slate-200 p-4 mt-4">
      <h4 className="font-semibold text-slate-800 text-sm mb-3">{title}</h4>
      <ul className="space-y-1.5">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2 text-sm text-slate-600">
            <span className="text-blue-400 mt-0.5 shrink-0">·</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function InfoRow({
  label,
  value,
  isEmail,
}: {
  label: string;
  value: string;
  isEmail?: boolean;
}) {
  return (
    <div className="flex gap-3 text-sm text-slate-600 mt-2">
      <span className="font-medium text-slate-700 shrink-0 w-40">{label}:</span>
      {isEmail ? (
        <a
          href={`mailto:${value}`}
          className="text-blue-600 hover:text-blue-700 underline underline-offset-2"
        >
          {value}
        </a>
      ) : (
        <span>{value}</span>
      )}
    </div>
  );
}

function PolicyFooter() {
  return (
    <footer className="bg-slate-950 py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-sm text-slate-500">
        <div className="flex items-center gap-2">
          <Image src="/survex_logo.png" alt="Survex" width={80} height={24} className="h-6 w-auto brightness-0 invert opacity-70" />
        </div>
        <p>© 2026 Survex. Built for South African small businesses.</p>
        <div className="flex gap-6">
          <Link href="/privacy-policy" className="hover:text-slate-300 transition-colors">Privacy Policy</Link>
          <Link href="/cookie-policy" className="hover:text-slate-300 transition-colors">Cookie Policy</Link>
          <Link href="/browse" className="hover:text-slate-300 transition-colors">Browse</Link>
        </div>
      </div>
    </footer>
  );
}
