/**
 * ⚠️  ATTORNEY REVIEW REQUIRED BEFORE PUBLICATION
 *
 * This Terms of Use document is a template drafted for internal review purposes.
 * It MUST be reviewed and approved by a qualified South African attorney before
 * being published or relied upon, with particular attention to:
 *
 *  1. The escrow / TradeSafe liability clauses (Section 9 and Section 18).
 *  2. TradeSafe's commercial terms and the implications of its ownership structure.
 *  3. Consumer Protection Act (CPA) applicability and cooling-off rights.
 *  4. ECTA compliance requirements for electronic transactions.
 *  5. POPIA processing and consent language.
 *  6. Commission rates and fee disclosure obligations.
 *
 * [ATTORNEY NOTE: TradeSafe's commercial terms and the implications of its
 * ownership structure require written confirmation before finalising the escrow
 * liability clauses in Sections 9, 17, and 18.]
 */

import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import MarketingNav from "@/components/common/MarketingNav";

export const metadata: Metadata = {
  title: "Terms of Use — Survex",
  description:
    "The Terms of Use governing your use of the Survex marketplace platform.",
};

const EFFECTIVE_DATE = "01 July 2026";
const LAST_UPDATED = "August 2026";
const COMPANY_NAME = "Mkhonto Tech and Engineering (Pty) Ltd";
const TRADING_NAME = "Survex";
const COMPANY_REG = "[COMPANY REGISTRATION NUMBER]";
const REGISTERED_ADDRESS = "16 Hester Rd, Dawn Park, Boksburg, Gauteng, 1474, South Africa";
const CONTACT_EMAIL = "admin@survex.co.za";
const WEBSITE = "www.survex.co.za";
const TRADESAFE_TERMS_URL = "[TRADESAFE TERMS AND CONDITIONS URL]";

export default function TermsPage() {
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
            Terms of Use
          </h1>
          <div className="flex flex-wrap gap-4 text-sm text-slate-400">
            <span>
              <span className="text-slate-500">Effective date:</span>{" "}
              {EFFECTIVE_DATE}
            </span>
            <span>
              <span className="text-slate-500">Last updated:</span>{" "}
              {LAST_UPDATED}
            </span>
          </div>
        </div>
      </section>

      {/* Content */}
      <section className="py-16 sm:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">

          {/* Intro */}
          <div className="rounded-2xl border border-blue-100 bg-blue-50 p-6 space-y-3">
            <p className="text-slate-700 leading-relaxed">
              These Terms of Use (&ldquo;Terms&rdquo;) govern your access to and
              use of the Survex online marketplace platform, operated by{" "}
              <strong>{COMPANY_NAME}</strong> (registration number{" "}
              <strong>{COMPANY_REG}</strong>), trading as{" "}
              <strong>{TRADING_NAME}</strong>, with registered address at{" "}
              {REGISTERED_ADDRESS} (&ldquo;Survex&rdquo;, &ldquo;we&rdquo;,
              &ldquo;us&rdquo;, &ldquo;our&rdquo;).
            </p>
            <p className="text-slate-700 leading-relaxed">
              By accessing or using the Survex platform at{" "}
              <strong>{WEBSITE}</strong>, you agree to be bound by these Terms
              and all policies referenced herein. If you do not agree, you must
              not use the platform.
            </p>
            <p className="text-slate-700 leading-relaxed">
              <strong>IMPORTANT — ESCROW NOTICE:</strong> All payments on
              Survex are processed and held in escrow by{" "}
              <strong>TradeSafe</strong>, a licensed independent third-party
              escrow provider. Survex does not hold, receive, control, or have
              access to user funds at any point. By transacting on Survex, you
              enter into a separate legal relationship with TradeSafe and agree
              to be bound by{" "}
              <a
                href={TRADESAFE_TERMS_URL}
                className="text-blue-600 hover:text-blue-700 underline underline-offset-2"
                target="_blank"
                rel="noopener noreferrer"
              >
                TradeSafe&apos;s Terms and Conditions
              </a>{" "}
              in addition to these Terms.
            </p>
          </div>

          {/* TABLE OF CONTENTS */}
          <nav className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <h2 className="font-semibold text-slate-900 mb-4 text-sm uppercase tracking-widest">
              Contents
            </h2>
            <ol className="grid sm:grid-cols-2 gap-x-8 gap-y-1.5">
              {[
                [1, "Definitions"],
                [2, "Acceptance of Terms"],
                [3, "Eligibility & Account Registration"],
                [4, "Nature of the Platform"],
                [5, "Seller Obligations"],
                [6, "Buyer Obligations"],
                [7, "Listings & Content"],
                [8, "Quotes & Transactions"],
                [9, "Payments, Escrow & Fees"],
                [10, "Off-Platform Transactions Prohibited"],
                [11, "Disputes & Arbitration"],
                [12, "AI Features Disclaimer"],
                [13, "Premium Seller Badge"],
                [14, "Prohibited Conduct"],
                [15, "Intellectual Property"],
                [16, "Privacy"],
                [17, "Suspension & Termination"],
                [18, "Disclaimers & Limitation of Liability"],
                [19, "Indemnity"],
                [20, "Changes to Terms"],
                [21, "Governing Law & Jurisdiction"],
                [22, "General Provisions"],
              ].map(([n, title]) => (
                <li key={String(n)}>
                  <a
                    href={`#section-${n}`}
                    className="text-sm text-blue-600 hover:text-blue-800 hover:underline"
                  >
                    {n}. {title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          {/* ── SECTION 1 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-1" number="1" title="Definitions">
            <p>In these Terms, the following words and expressions have the meanings assigned to them below:</p>
            <dl className="space-y-4 mt-4">
              {[
                ["Survex", `${COMPANY_NAME} (registration number ${COMPANY_REG}), trading as Survex, operating the Platform at ${WEBSITE}.`],
                ["Platform", "The Survex website, web application, and any associated mobile applications, APIs, and services available at survex.co.za."],
                ["User", "Any individual or entity that accesses or uses the Platform, whether as a Buyer, Seller, or visitor."],
                ["Buyer", "A User who purchases or seeks to purchase goods or services from a Seller through the Platform."],
                ["Seller", "A User who lists and offers products or services for sale through the Platform."],
                ["Listing", "A product or service offered for sale by a Seller on the Platform, including all associated descriptions, images, prices, and terms."],
                ["Quote", "A formal itemised price proposal submitted by a Seller to a Buyer within a service conversation on the Platform, which, once accepted by the Buyer, constitutes the binding commercial terms of that service Transaction."],
                ["Transaction", "Any completed or attempted sale of a product or service between a Buyer and a Seller facilitated through the Platform, including payment of the purchase price through TradeSafe."],
                ["Escrow", "The mechanism by which funds paid by a Buyer are held by TradeSafe in a segregated account, pending confirmation of delivery or completion, before being released to the Seller."],
                ["TradeSafe", "TradeSafe (Pty) Ltd, an independent, licensed third-party escrow provider registered in South Africa, which provides all payment holding and escrow services on the Platform. Survex is not affiliated with, an agent of, or responsible for TradeSafe."],
                ["Escrow Account", "The TradeSafe-controlled account into which Buyer funds are deposited and held pending release in accordance with TradeSafe's escrow terms and the transaction flow described in these Terms."],
                ["Content", "Any text, images, video, data, reviews, messages, or other material submitted, uploaded, or published by a User on the Platform."],
                ["Commission", "The fee charged by Survex to Sellers on completed Transactions, calculated as a percentage of the Gross Merchandise Value (GMV) of the Transaction, as disclosed at checkout. The Commission is currently 2.5%, an introductory rate that Survex may increase on prior written notice (see clause 9.5)."],
                ["CPA", "The Consumer Protection Act 68 of 2008, as amended."],
                ["ECTA", "The Electronic Communications and Transactions Act 25 of 2002, as amended."],
                ["POPIA", "The Protection of Personal Information Act 4 of 2013, as amended."],
              ].map(([term, definition]) => (
                <div key={String(term)} className="flex gap-4">
                  <dt className="font-semibold text-slate-900 shrink-0 w-36 pt-0.5 text-sm">{term}</dt>
                  <dd className="text-slate-600 text-sm leading-relaxed">{definition}</dd>
                </div>
              ))}
            </dl>
          </TermsSection>

          {/* ── SECTION 2 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-2" number="2" title="Acceptance of Terms">
            <Clause n="2.1">
              By accessing the Platform, creating an account, or using any feature of the Platform,
              you represent that you have read, understood, and agree to be bound by these Terms, our{" "}
              <Link href="/privacy-policy" className="text-blue-600 hover:underline">Privacy Policy</Link>,
              and our{" "}
              <Link href="/cookie-policy" className="text-blue-600 hover:underline">Cookie Policy</Link>,
              each of which is incorporated into these Terms by reference.
            </Clause>
            <Clause n="2.2">
              You must be at least 18 years of age and have the legal capacity to enter into binding
              contracts under South African law. If you are registering on behalf of a legal entity,
              you represent that you have authority to bind that entity to these Terms.
            </Clause>
            <Clause n="2.3">
              <strong>TradeSafe Terms — condition of transacting.</strong> By initiating or participating
              in any Transaction on the Platform (whether as Buyer or Seller), you unconditionally agree
              to be bound by TradeSafe&apos;s Terms and Conditions, available at{" "}
              <a
                href={TRADESAFE_TERMS_URL}
                className="text-blue-600 hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                {TRADESAFE_TERMS_URL}
              </a>{" "}
              (&ldquo;TradeSafe Terms&rdquo;). You acknowledge that by transacting, you enter into a
              direct and independent legal relationship with TradeSafe, separate from your relationship
              with Survex. In the event of any inconsistency between these Terms and the TradeSafe
              Terms regarding the holding, release, refund, or movement of escrowed funds, the
              TradeSafe Terms shall govern in respect of those escrow mechanics.
            </Clause>
            <Clause n="2.4">
              If you do not agree to these Terms or the TradeSafe Terms, you must immediately
              discontinue your use of the Platform and must not initiate any Transaction.
            </Clause>
            <Clause n="2.5">
              Survex reserves the right to modify these Terms at any time in accordance with
              Section 20. Your continued use of the Platform after changes are published constitutes
              acceptance of the revised Terms.
            </Clause>
          </TermsSection>

          {/* ── SECTION 3 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-3" number="3" title="Eligibility & Account Registration">
            <Clause n="3.1">
              To access most features of the Platform you must register an account. You may register
              using your email address and password, or via a supported third-party OAuth provider
              (currently Google). You are responsible for all activity under your account.
            </Clause>
            <Clause n="3.2">
              You agree to provide accurate, complete, and current information during registration and
              onboarding, and to keep your account information updated at all times. Providing false
              or misleading information is a material breach of these Terms.
            </Clause>
            <Clause n="3.3">
              You are responsible for maintaining the confidentiality of your login credentials.
              You agree to notify Survex immediately at{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-600 hover:underline">{CONTACT_EMAIL}</a>{" "}
              if you become aware of any unauthorised use of your account. Survex is not liable for
              any loss arising from unauthorised access resulting from your failure to safeguard your
              credentials.
            </Clause>
            <Clause n="3.4">
              Each User may hold only one active account at a time. Survex reserves the right to
              merge, suspend, or terminate duplicate accounts.
            </Clause>
            <Clause n="3.5">
              Sellers must complete the Survex business onboarding process before listing any products
              or services. Customers must complete customer onboarding before placing an order.
              Incomplete profiles may be restricted from certain Platform features.
            </Clause>
            <Clause n="3.6">
              Sellers must additionally complete TradeSafe&apos;s identity verification and bank account
              onboarding as a prerequisite to receiving payouts from the Platform. Survex cannot
              release or facilitate payment to a Seller who has not completed TradeSafe&apos;s onboarding
              requirements; this is governed exclusively by TradeSafe.
            </Clause>
          </TermsSection>

          {/* ── SECTION 4 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-4" number="4" title="Nature of the Platform">
            <Clause n="4.1">
              Survex operates as an online marketplace intermediary and technology platform. Survex
              is not a party to any contract for the sale of goods or provision of services formed
              between a Buyer and a Seller. All such contracts are formed directly between the
              relevant Buyer and Seller.
            </Clause>
            <Clause n="4.2">
              <strong>Survex is not a bank, payment institution, financial services provider, money
              transmitter, or escrow agent.</strong> Survex does not hold, receive, process, or
              have custody of user funds at any point. All payment holding, disbursement, and escrow
              functions are performed exclusively by TradeSafe as an independent third party.
            </Clause>
            <Clause n="4.3">
              Survex does not endorse, verify, warrant, or guarantee any Listing, any Seller&apos;s
              ability to perform, or the quality, safety, legality, or accuracy of any goods or
              services listed on the Platform. Users transact at their own risk, subject to the
              protections provided by the escrow mechanism and the dispute process.
            </Clause>
            <Clause n="4.4">
              Survex does not make representations regarding the identity, creditworthiness, or
              legal status of any User. Users are encouraged to exercise reasonable care and diligence
              before entering into any Transaction.
            </Clause>
            <Clause n="4.5">
              Survex&apos;s role is limited to: (a) providing and operating the Platform technology;
              (b) facilitating discovery between Buyers and Sellers; (c) providing a built-in
              communication and quoting system; (d) instructing TradeSafe to create and manage
              escrow allocations in accordance with Transaction outcomes; and (e) providing a
              structured dispute and mediation process.
            </Clause>
          </TermsSection>

          {/* ── SECTION 5 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-5" number="5" title="Seller Obligations">
            <Clause n="5.1">
              Sellers must ensure that all Listings are accurate, complete, not misleading, and
              up-to-date. Listing prices must be inclusive of any applicable VAT. Sellers must
              promptly update or remove Listings if goods or services become unavailable.
            </Clause>
            <Clause n="5.2">
              Sellers warrant that they have full legal authority, title, and rights to offer and
              sell the goods or services listed, and that doing so does not infringe any third
              party&apos;s intellectual property, contractual, or statutory rights.
            </Clause>
            <Clause n="5.3">
              Sellers are solely responsible for compliance with all applicable South African laws
              and regulations, including (without limitation): the Consumer Protection Act; the Value
              Added Tax Act; the Income Tax Act; applicable trade, import/export, and product
              safety regulations; and any sector-specific licensing requirements. Survex does not
              assume and expressly disclaims any responsibility for Sellers&apos; tax or regulatory
              compliance.
            </Clause>
            <Clause n="5.4">
              Sellers must honour confirmed Quotes, deliver goods within the timeframes communicated
              to Buyers, and complete services in accordance with agreed milestones and scope.
              Failure to do so may result in dispute, escrow reversal, and/or account suspension.
            </Clause>
            <Clause n="5.5">
              <strong>TradeSafe onboarding and payouts.</strong> Sellers must complete TradeSafe&apos;s
              identity verification and bank account linking process before any funds can be disbursed
              to them. Payout eligibility, timing, and the mechanics of fund release are governed
              by TradeSafe&apos;s terms and are entirely outside Survex&apos;s control. Survex is not
              liable for any delay, failure, or refusal by TradeSafe to disburse funds to a Seller.
            </Clause>
            <Clause n="5.6">
              <strong>Prohibited items.</strong> Sellers may not list the following:
            </Clause>
            <ProhibitedList items={[
              "Second-hand, pre-owned, or refurbished goods (at the current stage of platform launch; this restriction may be reviewed in future).",
              "Illegal, counterfeit, or stolen goods or services.",
              "Goods or services that are restricted or require a licence, permit, or regulatory approval that the Seller does not hold.",
              "Tobacco, alcohol, weapons, ammunition, hazardous materials, or controlled substances.",
              "Adult, obscene, or offensive content.",
              "Services designed to harm, defraud, mislead, or illegally discriminate against any person.",
              "Any item or service whose listing, sale, or distribution is prohibited by South African law.",
            ]} />
            <Clause n="5.7">
              Sellers acknowledge that Survex charges a Commission on completed Transactions (see
              Section 9) and agree to this deduction from proceeds disbursed via TradeSafe. Sellers
              further acknowledge that the current Commission is an introductory rate and may be
              adjusted by Survex on prior written notice in accordance with clause 9.5.
            </Clause>
          </TermsSection>

          {/* ── SECTION 6 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-6" number="6" title="Buyer Obligations">
            <Clause n="6.1">
              Buyers must provide accurate, complete delivery addresses and contact information when
              placing orders. Survex and Sellers are not responsible for non-delivery arising from
              incorrect information provided by the Buyer.
            </Clause>
            <Clause n="6.2">
              <strong>Buyers must pay exclusively through the TradeSafe escrow payment flow
              provided on the Platform.</strong> Any attempt to pay a Seller directly (outside the
              Platform&apos;s checkout and escrow process) is a breach of these Terms and removes all
              dispute and refund protections afforded by the escrow mechanism.
            </Clause>
            <Clause n="6.3">
              Buyers must act in good faith in all interactions with Sellers and in any dispute
              process. Raising false, exaggerated, or bad-faith disputes is a breach of these Terms
              and may result in account suspension and liability for any resulting losses.
            </Clause>
            <Clause n="6.4">
              Buyers are responsible for reviewing Listings, service descriptions, and Quotes
              carefully before committing to a Transaction. Survex does not guarantee that goods or
              services will meet a Buyer&apos;s specific requirements.
            </Clause>
            <Clause n="6.5">
              A Buyer who confirms delivery (or whose confirmation is deemed given after the
              applicable timeout period) acknowledges that confirmation triggers the release of
              escrowed funds to the Seller by TradeSafe. Once funds have been released by TradeSafe,
              they cannot be recovered through the Platform&apos;s dispute mechanism.
            </Clause>
          </TermsSection>

          {/* ── SECTION 7 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-7" number="7" title="Listings & Content">
            <Clause n="7.1">
              Users are solely responsible for the accuracy, legality, and appropriateness of all
              Content they submit to the Platform. By submitting Content, you represent and warrant
              that you own or have all necessary rights, licences, and consents to submit it, and
              that it does not infringe any third party&apos;s rights.
            </Clause>
            <Clause n="7.2">
              By submitting Content to the Platform, you grant Survex a worldwide, non-exclusive,
              royalty-free, sublicensable licence to host, display, reproduce, distribute, and adapt
              that Content solely for the purpose of operating and promoting the Platform. This
              licence continues for as long as the Content is on the Platform and for a reasonable
              period after removal for backup and archival purposes.
            </Clause>
            <Clause n="7.3">
              Survex reserves the right, without notice or liability, to remove, hide, or modify
              any Content that: (a) violates these Terms; (b) is inaccurate, misleading, or
              offensive; (c) infringes any third party&apos;s rights; or (d) Survex reasonably considers
              harmful to the Platform, its users, or third parties.
            </Clause>
            <Clause n="7.4">
              Listing images must accurately represent the goods or services offered. Use of stock
              photographs to misrepresent products constitutes a breach of these Terms.
            </Clause>
            <Clause n="7.5">
              Survex does not pre-screen all Content prior to publication and makes no representations
              as to its accuracy or completeness. The existence of a Listing on the Platform is
              not an endorsement by Survex of the Seller or the listed goods or services.
            </Clause>
          </TermsSection>

          {/* ── SECTION 8 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-8" number="8" title="Quotes & Transactions">
            <Clause n="8.1">
              <strong>Product transactions.</strong> A Buyer adds one or more products to their cart
              and proceeds to checkout. By completing checkout, the Buyer makes a binding offer to
              purchase the listed products at the stated price. A binding contract is formed between
              the Buyer and the Seller upon confirmed payment into TradeSafe escrow.
            </Clause>
            <Clause n="8.2">
              <strong>Service transactions.</strong> A Buyer initiates a service conversation with
              a Seller. The Seller may submit a Quote to the Buyer setting out the scope of services,
              itemised pricing, and milestones. A binding contract is formed between the Buyer and
              the Seller upon the Buyer&apos;s acceptance of the Quote within the Platform.
            </Clause>
            <Clause n="8.3">
              All Transactions — whether for products or services — must be paid for exclusively
              through the TradeSafe escrow payment flow integrated into the Platform&apos;s checkout.
              Survex does not accept, process, or hold payments. Payment is made directly into the
              TradeSafe Escrow Account upon checkout.
            </Clause>
            <Clause n="8.4">
              Accepted Quotes are legally binding on both Seller and Buyer. Sellers may not
              unilaterally vary the price, scope, or delivery terms of an accepted Quote without
              the Buyer&apos;s agreement.
            </Clause>
            <Clause n="8.5">
              Survex provides a messaging and quoting system as a convenience tool. Survex is not
              a party to any communications between Buyers and Sellers and is not responsible for
              the content of any Quote, negotiation, or agreement reached between Users.
            </Clause>
          </TermsSection>

          {/* ── SECTION 9 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-9" number="9" title="Payments, Escrow & Fees">
            <EscrowHighlight>
              All payments on Survex are processed and held exclusively by TradeSafe, a licensed
              independent third-party escrow provider. Survex does not hold, receive, process,
              or have custody of user funds at any time. The following provisions describe the
              payment and escrow mechanics as they operate through TradeSafe.
            </EscrowHighlight>

            <Clause n="9.1">
              <strong>Escrow mechanism.</strong> When a Buyer pays for a product or accepts a service
              Quote, funds are transferred directly into the TradeSafe Escrow Account. TradeSafe holds
              these funds in escrow pending confirmation of delivery or completion of the service or
              milestone. Survex instructs TradeSafe to create and manage escrow allocations; however,
              TradeSafe independently controls the holding, movement, and release of all funds in
              accordance with its own terms.
            </Clause>
            <Clause n="9.2">
              <strong>Fund release.</strong> Escrowed funds are released by TradeSafe to the Seller
              upon: (a) the Buyer&apos;s explicit confirmation of delivery or service completion on the
              Platform; or (b) the expiry of a defined timeout period (as set out in the Platform&apos;s
              documented flow) without the Buyer raising a dispute, whichever occurs first. The timing
              and mechanics of fund release are subject to TradeSafe&apos;s processes.
            </Clause>
            <Clause n="9.3">
              <strong>Milestone-based service payments.</strong> For multi-stage services, funds may
              be released in tranches corresponding to agreed milestones. Each milestone constitutes
              a separate escrow allocation administered by TradeSafe. Release of funds for each
              milestone is triggered by completion confirmation in accordance with clauses 9.2.
            </Clause>
            <Clause n="9.4">
              <strong>TradeSafe legal relationship.</strong> By transacting on the Platform, each
              User unconditionally agrees to TradeSafe&apos;s Terms and Conditions (see clause 2.3 and{" "}
              <a href={TRADESAFE_TERMS_URL} className="text-blue-600 hover:underline" target="_blank" rel="noopener noreferrer">{TRADESAFE_TERMS_URL}</a>)
              and acknowledges that: (i) they enter into a direct legal relationship with TradeSafe
              independent of Survex; (ii) TradeSafe is solely responsible for the custody and
              disbursement of funds; and (iii) Survex has no authority to override, delay, or
              accelerate any TradeSafe action regarding escrowed funds.
            </Clause>
            <Clause n="9.5">
              <strong>Commission.</strong> Survex charges Sellers a Commission of{" "}
              <strong>2.5%</strong> of the GMV of each completed Transaction. The Commission, together
              with any applicable TradeSafe escrow fees and payment gateway fees, is disclosed to the
              Seller at checkout and deducted from the proceeds disbursed by TradeSafe.
            </Clause>
            <Clause n="9.5.1">
              <strong>Introductory rate.</strong> The 2.5% Commission in clause 9.5 is an
              introductory rate offered while Survex establishes its marketplace. It is not
              fixed for the lifetime of a Seller&apos;s account, and Sellers should not rely on
              it remaining unchanged indefinitely.
            </Clause>
            <Clause n="9.5.2">
              <strong>Increases and notice.</strong> Survex may increase the Commission at its
              discretion. Survex will give Sellers written notice of at least 30 (thirty)
              calendar days before any increase takes effect, sent by email to the address
              registered on the Seller&apos;s account and by prominent notice within the Seller
              dashboard. No increase applies retrospectively: any Transaction already initiated,
              quoted, or held in escrow before the effective date is settled at the Commission
              rate applicable when it was initiated.
            </Clause>
            <Clause n="9.5.3">
              <strong>Your options.</strong> A Seller who does not accept an increased Commission
              may stop listing and close their account before the effective date, without penalty.
              Continued use of the Platform to complete Transactions after the effective date
              constitutes acceptance of the revised Commission.
            </Clause>
            <Clause n="9.6">
              <strong>Payment gateway and escrow fees.</strong> In addition to the Survex Commission,
              TradeSafe charges its own escrow and transaction fees, and Peach Payments (Survex&apos;s
              payment gateway) charges processing fees. These fees are independent of Survex, are
              disclosed at checkout, and may change in accordance with TradeSafe&apos;s and Peach
              Payments&apos; own pricing terms.
            </Clause>
            <Clause n="9.7">
              <strong>Currency.</strong> All Transactions on the Platform are conducted in South
              African Rand (ZAR). Survex does not support foreign currency transactions.
            </Clause>
            <Clause n="9.8">
              <strong>Payout eligibility.</strong> Sellers must have completed TradeSafe&apos;s FICA
              verification and bank account linking to receive payouts. Survex cannot facilitate
              or compel TradeSafe to disburse funds to a Seller who has not met TradeSafe&apos;s
              onboarding requirements. Survex is not responsible for delays or non-payment arising
              from a Seller&apos;s failure to complete this process.
            </Clause>
            <Clause n="9.9">
              <strong>Survex has no custody of funds.</strong> Users expressly acknowledge that
              Survex is not a bank, payment institution, financial services provider, or escrow
              agent, and that no funds are ever held by Survex. Any claim for loss, delay, or
              misapplication of escrowed funds must be directed to TradeSafe in accordance with
              TradeSafe&apos;s terms.
            </Clause>
            <Clause n="9.10">
              <strong>Refunds.</strong> Refunds of escrowed funds are executed by TradeSafe in
              accordance with TradeSafe&apos;s terms and the outcome of the Platform&apos;s dispute process
              (see Section 11). Survex cannot unilaterally issue, prevent, or reverse a refund
              outside the defined Platform and TradeSafe flow.
            </Clause>
          </TermsSection>

          {/* ── SECTION 10 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-10" number="10" title="Off-Platform Transactions Prohibited">
            <Clause n="10.1">
              Users are strictly prohibited from using the Platform to initiate contact with other
              Users and then completing any Transaction (payment for goods or services) outside the
              Platform&apos;s checkout and TradeSafe escrow flow, whether to avoid Commission fees or
              for any other reason.
            </Clause>
            <Clause n="10.2">
              Soliciting or agreeing to off-platform transactions is a material breach of these Terms.
              Upon detection, Survex may: (a) immediately suspend or permanently terminate the
              accounts of all Users involved; (b) pursue recovery of Commission and applicable fees
              as damages; and (c) report the conduct to relevant authorities if it involves fraud
              or other illegal activity.
            </Clause>
            <Clause n="10.3">
              Users who transact outside the Platform lose all protections offered by the escrow
              mechanism, dispute process, and review system. Survex accepts no liability for any
              loss arising from off-platform transactions.
            </Clause>
            <Clause n="10.4">
              The sharing of personal banking details, EFT instructions, or payment links (other
              than through the Platform&apos;s official checkout) within Platform messages is prohibited
              and may result in suspension.
            </Clause>
          </TermsSection>

          {/* ── SECTION 11 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-11" number="11" title="Disputes & Arbitration">
            <Clause n="11.1">
              <strong>Raising a dispute.</strong> A Buyer may raise a dispute regarding a product
              or service Transaction within the defined dispute window, visible on the relevant order
              or milestone page. Disputes must be raised in good faith and supported by relevant
              evidence.
            </Clause>
            <Clause n="11.2">
              <strong>Dispute stages.</strong> The Platform operates a multi-stage dispute process:
              (a) <em>Buyer–Seller negotiation</em> — the parties are given an initial period to
              resolve the dispute directly through the Platform&apos;s messaging system;
              (b) <em>Survex-mediated arbitration</em> — if unresolved, Survex reviews the evidence
              and may propose a resolution (full refund to Buyer or full release to Seller);
              (c) <em>Consent mechanism</em> — both parties must consent to Survex&apos;s proposed
              resolution within a defined window (currently 24 hours) for it to be executed;
              (d) <em>TradeSafe escalation</em> — if either party rejects Survex&apos;s proposed
              resolution, or if the consent window expires without both parties responding, the
              dispute is escalated to TradeSafe for resolution in accordance with TradeSafe&apos;s
              own arbitration and dispute processes.
            </Clause>
            <Clause n="11.3">
              <strong>Survex&apos;s mediation role.</strong> Survex&apos;s role in steps (b) and (c) above
              is that of a facilitating intermediary only. Survex&apos;s proposed resolution is a
              recommendation requiring both parties&apos; consent; it does not constitute a binding
              arbitral award. Survex is not a dispute resolution provider and does not provide legal
              or arbitration services.
            </Clause>
            <Clause n="11.4">
              <strong>TradeSafe&apos;s arbitration.</strong> Upon escalation to TradeSafe under clause
              11.2(d), the resolution of the dispute and any movement of escrowed funds is governed
              exclusively by TradeSafe&apos;s terms, processes, and decisions. Survex has no authority
              to override, delay, or compel any action by TradeSafe in this context, and is not
              liable for TradeSafe&apos;s decisions or any resulting loss.
            </Clause>
            <Clause n="11.5">
              Evidence submitted by parties during a dispute (including photographs, messages, and
              documentation) may be shared with TradeSafe in the event of escalation. By submitting
              evidence, you consent to this disclosure.
            </Clause>
            <Clause n="11.6">
              Users who are found to have raised fraudulent or bad-faith disputes will be subject
              to account suspension and may be liable for costs, losses, and damages caused to the
              other party and to Survex.
            </Clause>
          </TermsSection>

          {/* ── SECTION 12 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-12" number="12" title="AI Features Disclaimer">
            <Clause n="12.1">
              Survex offers AI-powered business intelligence features to Sellers, including but not
              limited to performance insights, pricing suggestions, and business improvement
              recommendations. These features are provided for <strong>informational purposes
              only</strong>.
            </Clause>
            <Clause n="12.2">
              AI-generated content and recommendations do not constitute financial, legal, tax,
              investment, or professional business advice. Users must not rely on AI features as
              the sole basis for any business, financial, or legal decision. Survex strongly
              recommends obtaining independent professional advice.
            </Clause>
            <Clause n="12.3">
              Survex does not guarantee the accuracy, completeness, timeliness, or fitness for
              purpose of any AI-generated output. AI systems may produce incorrect, outdated, or
              misleading results. Survex accepts no liability for any loss arising from reliance
              on AI-generated content.
            </Clause>
            <Clause n="12.4">
              AI features are provided by third-party AI infrastructure providers. Survex is not
              responsible for the availability, performance, or outputs of underlying third-party
              AI models. AI feature availability may be subject to usage tiers tied to transaction
              volume, as set out in the Platform&apos;s documentation from time to time.
            </Clause>
          </TermsSection>

          {/* ── SECTION 13 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-13" number="13" title="Premium Seller Badge">
            <Clause n="13.1">
              Survex may award a &ldquo;Premium Seller&rdquo; badge to Sellers who meet certain
              performance criteria, which may include (without limitation): transaction volume,
              review scores, dispute rate, and response time.
            </Clause>
            <Clause n="13.2">
              The Premium Seller badge is awarded entirely at Survex&apos;s discretion. It does not
              constitute a warranty, endorsement, or guarantee of a Seller&apos;s performance or the
              quality of their goods or services.
            </Clause>
            <Clause n="13.3">
              Survex reserves the right to revoke the badge at any time, without notice, if a
              Seller&apos;s performance falls below the applicable criteria, or if the Seller is found
              to have engaged in any prohibited conduct under these Terms. Revocation does not
              entitle the Seller to any compensation.
            </Clause>
            <Clause n="13.4">
              Sellers must not misrepresent their badge status or claim to be a Premium Seller
              outside the Platform without current, valid badge status.
            </Clause>
          </TermsSection>

          {/* ── SECTION 14 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-14" number="14" title="Prohibited Conduct">
            <p className="text-slate-600">Users must not engage in any of the following:</p>
            <ProhibitedList items={[
              "Listing, selling, or purchasing any item or service prohibited under clause 5.6 or applicable South African law.",
              "Conducting, soliciting, or facilitating any Transaction outside the Platform&apos;s escrow payment flow.",
              "Submitting false, misleading, or inaccurate information in any Listing, Quote, review, or dispute.",
              "Manipulating, incentivising, coercing, or fabricating reviews, ratings, or feedback.",
              "Creating multiple accounts to circumvent suspension, bypass limits, or manipulate Platform metrics.",
              "Using automated tools, bots, scripts, or scrapers to access, collect data from, or interact with the Platform without Survex&apos;s written consent.",
              "Reverse engineering, decompiling, or attempting to extract the source code of the Platform.",
              "Interfering with the Platform&apos;s technical infrastructure, including denial-of-service attacks, injection attacks, or unauthorised access attempts.",
              "Impersonating another User, Survex, TradeSafe, or any other person or entity.",
              "Using the Platform to transmit spam, malware, phishing messages, or unsolicited commercial communications.",
              "Engaging in any form of fraud, misrepresentation, or deceptive conduct.",
              "Harassing, threatening, defaming, or discriminating against any User or third party.",
              "Sharing another User&apos;s personal information obtained through the Platform for any purpose unrelated to the Transaction in question.",
              "Circumventing or attempting to circumvent any content moderation, access control, or security feature of the Platform.",
            ]} />
          </TermsSection>

          {/* ── SECTION 15 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-15" number="15" title="Intellectual Property">
            <Clause n="15.1">
              Survex and its licensors own all intellectual property rights in and to the Platform,
              including the software, design, trademarks, trade names, logos, trade dress, and all
              Content created by Survex. Nothing in these Terms transfers any intellectual property
              rights to any User.
            </Clause>
            <Clause n="15.2">
              Subject to these Terms, Survex grants you a limited, non-exclusive, non-transferable,
              revocable licence to access and use the Platform solely for its intended purpose of
              browsing, listing, and transacting as a Buyer or Seller.
            </Clause>
            <Clause n="15.3">
              The Survex name, logo, and associated marks are trademarks of {COMPANY_NAME} or its
              affiliates. You may not use any Survex trademark without prior written permission.
            </Clause>
            <Clause n="15.4">
              You retain ownership of Content you submit to the Platform, subject to the licence
              granted in clause 7.2. You warrant that your Content does not infringe any third
              party&apos;s intellectual property rights.
            </Clause>
            <Clause n="15.5">
              If you believe that any Content on the Platform infringes your intellectual property
              rights, please notify Survex at{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-600 hover:underline">{CONTACT_EMAIL}</a>{" "}
              with details of the alleged infringement.
            </Clause>
          </TermsSection>

          {/* ── SECTION 16 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-16" number="16" title="Privacy">
            <Clause n="16.1">
              Survex processes personal information in accordance with its{" "}
              <Link href="/privacy-policy" className="text-blue-600 hover:underline">Privacy Policy</Link>,
              which is incorporated into these Terms by reference and complies with POPIA.
              By using the Platform, you consent to the collection and processing of your
              personal information as described in the Privacy Policy.
            </Clause>
            <Clause n="16.2">
              Personal information may be shared with third-party service providers including
              Supabase (database and authentication), TradeSafe (escrow and identity verification),
              Peach Payments (payment processing), Resend (transactional emails), and Vercel
              (hosting). Each provider processes data in accordance with their own privacy policies
              and applicable law.
            </Clause>
            <Clause n="16.3">
              Survex processes personal information on a lawful basis as described in the Privacy
              Policy. Users have the right to access, correct, and request deletion of their
              personal information, subject to legal retention obligations, in accordance with POPIA.
            </Clause>
            <Clause n="16.4">
              By registering on Survex, you acknowledge and consent to the limited sharing of
              certain personal information with the counterparty to a Transaction (for example,
              delivery address shared with a Seller) as reasonably necessary to complete the
              Transaction.
            </Clause>
          </TermsSection>

          {/* ── SECTION 17 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-17" number="17" title="Suspension & Termination">
            <Clause n="17.1">
              Survex reserves the right, in its sole and reasonable discretion, to suspend, restrict,
              or permanently terminate any User&apos;s access to the Platform, with or without prior
              notice, where: (a) the User breaches any provision of these Terms; (b) Survex
              reasonably suspects fraudulent, illegal, or harmful activity; (c) the User&apos;s actions
              expose Survex or other Users to legal or reputational risk; or (d) required by
              applicable law or a competent authority.
            </Clause>
            <Clause n="17.2">
              Survex will endeavour to provide reasonable notice before suspension where doing
              so does not compromise security, prevent fraud, or conflict with legal obligations.
            </Clause>
            <Clause n="17.3">
              <strong>Effect on escrowed funds upon termination.</strong> If a User&apos;s account is
              suspended or terminated while funds are held in TradeSafe escrow in connection with
              a pending Transaction, the handling, holding, and release of those funds is governed
              exclusively by TradeSafe&apos;s terms and processes. Survex has no authority to freeze,
              release, or redirect funds held by TradeSafe in this scenario and is not liable for
              any resulting loss.
            </Clause>
            <Clause n="17.4">
              A User may terminate their own account at any time by contacting Survex at{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-600 hover:underline">{CONTACT_EMAIL}</a>.
              Account termination does not affect Transactions already in progress or any
              outstanding payment obligations to Survex.
            </Clause>
            <Clause n="17.5">
              Provisions of these Terms that by their nature should survive termination — including
              clauses relating to intellectual property, indemnity, limitation of liability, payment
              obligations, and governing law — shall continue in force after termination.
            </Clause>
          </TermsSection>

          {/* ── SECTION 18 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-18" number="18" title="Disclaimers & Limitation of Liability">
            <EscrowHighlight>
              The following limitations reflect Survex&apos;s role as a marketplace intermediary that
              does not hold funds, control Sellers&apos; performance, or operate as a financial services
              provider. Survex is NOT the seller of any goods or services, and is NOT a bank, escrow
              agent, or financial institution.
            </EscrowHighlight>
            <Clause n="18.1">
              <strong>Platform &ldquo;as is&rdquo;.</strong> The Platform is provided &ldquo;as is&rdquo; and
              &ldquo;as available&rdquo; without any warranties of any kind, express or implied, including
              fitness for a particular purpose, merchantability, or uninterrupted availability.
              Survex does not warrant that the Platform will be error-free, secure, or continuously
              available.
            </Clause>
            <Clause n="18.2">
              <strong>Buyer–Seller transactions.</strong> Survex is not liable for: (a) a Seller&apos;s
              failure to deliver goods or perform services; (b) the quality, safety, legality, or
              fitness for purpose of any listed goods or services; (c) a Buyer&apos;s failure to
              pay or to confirm delivery; or (d) any dispute between Buyers and Sellers. These
              matters are governed by the escrow mechanism and the dispute process.
            </Clause>
            <Clause n="18.3">
              <strong>TradeSafe — no liability.</strong> Survex is not liable, under any
              circumstances and to the maximum extent permitted by law, for: (a) TradeSafe&apos;s acts,
              omissions, errors, or delays; (b) TradeSafe&apos;s system downtime or technical failures;
              (c) TradeSafe&apos;s decision to withhold, delay, or refuse to release escrowed funds;
              (d) TradeSafe&apos;s insolvency, liquidation, or business failure; (e) any loss of funds
              held by TradeSafe; or (f) any action or inaction by TradeSafe in connection with a
              dispute or arbitration. All such matters are subject solely to TradeSafe&apos;s liability
              under TradeSafe&apos;s own terms.
            </Clause>
            <Clause n="18.4">
              <strong>AI features.</strong> Survex is not liable for any loss arising from reliance
              on AI-generated content, recommendations, or outputs (see Section 12).
            </Clause>
            <Clause n="18.5">
              <strong>Third-party providers.</strong> Survex is not liable for any acts, omissions,
              failures, or breaches of any third-party service provider, including (without
              limitation) Supabase, TradeSafe, Peach Payments, Resend, Vercel, or any AI model
              provider.
            </Clause>
            <Clause n="18.6">
              <strong>Liability cap.</strong> To the maximum extent permitted by applicable South
              African law, Survex&apos;s aggregate liability to any User for any claim arising out of
              or in connection with these Terms or the Platform shall not exceed the total
              Commission paid by that User (as Seller) or the total Transaction amount paid by
              that User (as Buyer) in the three calendar months preceding the event giving rise
              to the claim.
            </Clause>
            <Clause n="18.7">
              <strong>Consumer Protection Act.</strong> Nothing in this Section 18 limits or
              excludes any right or remedy you may have under the Consumer Protection Act 68 of
              2008, or any other applicable South African consumer protection legislation, to the
              extent that such rights or remedies cannot lawfully be excluded.
            </Clause>
            <Clause n="18.8">
              Survex will not be liable for any indirect, incidental, special, consequential,
              or punitive loss or damage, including loss of profit, revenue, business, data,
              goodwill, or opportunity, whether arising in contract, delict (including negligence),
              or otherwise, even if advised of the possibility of such loss.
            </Clause>
          </TermsSection>

          {/* ── SECTION 19 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-19" number="19" title="Indemnity">
            <Clause n="19.1">
              You agree to indemnify, defend, and hold harmless Survex, {COMPANY_NAME}, and their
              respective directors, officers, employees, agents, and contractors from and against
              any and all claims, damages, losses, costs (including reasonable legal fees), and
              liabilities arising out of or in connection with:
            </Clause>
            <ProhibitedList items={[
              "Your use of or access to the Platform.",
              "Any Content you submit, post, or transmit through the Platform.",
              "Your breach of any provision of these Terms.",
              "Your breach of any applicable law, regulation, or third-party right (including intellectual property rights).",
              "Any Transaction you conduct on or through the Platform, including disputes with other Users.",
              "Your violation of TradeSafe&apos;s terms or your off-platform transaction activity.",
            ]} />
            <Clause n="19.2">
              Survex reserves the right, at your expense, to assume exclusive control of the defence
              of any matter subject to indemnification under clause 19.1, and you agree to cooperate
              with Survex in asserting any available defences.
            </Clause>
          </TermsSection>

          {/* ── SECTION 20 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-20" number="20" title="Changes to Terms">
            <Clause n="20.1">
              Survex reserves the right to modify these Terms at any time. Where changes are
              material, Survex will provide at least 14 (fourteen) calendar days&apos; notice by
              email to the address registered on your account, by prominent notice on the Platform,
              or both. Non-material changes (such as formatting, clarifications, or corrections
              that do not affect User rights) may be made without notice.
            </Clause>
            <Clause n="20.2">
              Your continued use of the Platform after the notice period has elapsed constitutes
              your acceptance of the revised Terms. If you do not agree to the revised Terms, you
              must cease using the Platform and may close your account before the changes take
              effect.
            </Clause>
            <Clause n="20.3">
              The current version of these Terms is always available at{" "}
              <Link href="/terms" className="text-blue-600 hover:underline">survex.co.za/terms</Link>.
              Survex encourages Users to review these Terms periodically.
            </Clause>
            <Clause n="20.4">
              Survex may also update Commission rates, fee structures, and Platform features from
              time to time. Changes to fees will be communicated in accordance with this clause
              and will take effect from the notified date.
            </Clause>
          </TermsSection>

          {/* ── SECTION 21 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-21" number="21" title="Governing Law & Jurisdiction">
            <Clause n="21.1">
              These Terms and any dispute or claim arising out of or in connection with them
              (including non-contractual disputes) shall be governed by and construed in accordance
              with the laws of the Republic of South Africa.
            </Clause>
            <Clause n="21.2">
              The parties consent to the non-exclusive jurisdiction of the South African courts
              in respect of any dispute arising under or in connection with these Terms. The
              parties agree to attempt to resolve any dispute amicably before resorting to
              litigation.
            </Clause>
            <Clause n="21.3">
              Nothing in this clause limits Survex&apos;s right to seek urgent or interim relief
              from any competent court.
            </Clause>
          </TermsSection>

          {/* ── SECTION 22 ─────────────────────────────────────────────────────── */}
          <TermsSection id="section-22" number="22" title="General Provisions">
            <Clause n="22.1">
              <strong>Severability.</strong> If any provision of these Terms is held invalid,
              unlawful, or unenforceable by a court of competent jurisdiction, that provision
              shall be deemed modified to the minimum extent necessary to make it valid and
              enforceable. If modification is not possible, the provision shall be severed, and
              the remaining Terms shall continue in full force and effect.
            </Clause>
            <Clause n="22.2">
              <strong>Entire agreement.</strong> These Terms, together with the Privacy Policy,
              Cookie Policy, and any other policies or agreements expressly incorporated herein,
              constitute the entire agreement between you and Survex regarding your use of the
              Platform and supersede all prior representations, agreements, and understandings
              relating to the same subject matter.
            </Clause>
            <Clause n="22.3">
              <strong>No waiver.</strong> Survex&apos;s failure to enforce any provision of these
              Terms on any occasion does not constitute a waiver of its right to enforce that
              provision or any other provision in the future.
            </Clause>
            <Clause n="22.4">
              <strong>Assignment.</strong> You may not assign or transfer your rights or obligations
              under these Terms without Survex&apos;s prior written consent. Survex may assign these
              Terms or its rights hereunder to any affiliate, successor, or acquirer without
              restriction.
            </Clause>
            <Clause n="22.5">
              <strong>Relationship of the parties.</strong> Nothing in these Terms creates a
              partnership, joint venture, agency, employment, or franchise relationship between
              you and Survex.
            </Clause>
            <Clause n="22.6">
              <strong>Notices.</strong> Notices to Survex must be sent to{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-600 hover:underline">{CONTACT_EMAIL}</a>{" "}
              or to the registered address: {REGISTERED_ADDRESS}. Notices from Survex to Users
              will be sent to the email address registered on the User&apos;s account and shall be
              deemed received 24 hours after sending.
            </Clause>
            <Clause n="22.7">
              <strong>Electronic transactions (ECTA).</strong> These Terms constitute an
              agreement entered into electronically in terms of the Electronic Communications
              and Transactions Act 25 of 2002. You consent to receiving communications, notices,
              and documents from Survex electronically.
            </Clause>
            <Clause n="22.8">
              <strong>Language.</strong> These Terms are drawn up in English. In the event of
              any conflict or ambiguity between the English version and any translated version,
              the English version shall prevail.
            </Clause>
          </TermsSection>

          {/* Contact box */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <h3 className="font-semibold text-slate-900 mb-3">Questions about these Terms?</h3>
            <p className="text-slate-600 text-sm leading-relaxed mb-3">
              Contact us at any time — we&apos;re happy to clarify anything in this document.
            </p>
            <div className="space-y-1 text-sm text-slate-700">
              <p><strong>{COMPANY_NAME}</strong> trading as {TRADING_NAME}</p>
              <p>
                Email:{" "}
                <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-600 hover:underline">{CONTACT_EMAIL}</a>
              </p>
              <p>Website: <Link href="/" className="text-blue-600 hover:underline">{WEBSITE}</Link></p>
              <p>Address: {REGISTERED_ADDRESS}</p>
            </div>
          </div>

        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-950 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-sm text-slate-500">
          <div className="flex items-center gap-2">
            <Image src="/survex_logo.png" alt="Survex" width={80} height={24} className="h-6 w-auto brightness-0 invert opacity-70" />
          </div>
          <p>© 2026 Survex. Built for South African small businesses.</p>
          <div className="flex gap-6">
            <Link href="/terms" className="hover:text-slate-300 transition-colors">Terms</Link>
            <Link href="/privacy-policy" className="hover:text-slate-300 transition-colors">Privacy Policy</Link>
            <Link href="/cookie-policy" className="hover:text-slate-300 transition-colors">Cookie Policy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function TermsSection({
  id,
  number,
  title,
  children,
}: {
  id: string;
  number: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24">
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

function Clause({
  n,
  children,
}: {
  n: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-4">
      <span className="text-slate-400 text-sm shrink-0 w-10 pt-0.5 font-mono">{n}</span>
      <p className="text-sm text-slate-600 leading-relaxed flex-1">{children}</p>
    </div>
  );
}

function EscrowHighlight({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 mb-4">
      <p className="text-sm text-amber-900 leading-relaxed font-medium">{children}</p>
    </div>
  );
}

function ProhibitedList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2 mt-2 ml-14">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2 text-sm text-slate-600">
          <span className="text-slate-400 shrink-0 mt-0.5">({String.fromCharCode(97 + i)})</span>
          <span dangerouslySetInnerHTML={{ __html: item }} />
        </li>
      ))}
    </ul>
  );
}
