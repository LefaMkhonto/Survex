import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import MarketingNav from "@/components/common/MarketingNav";

export const metadata: Metadata = {
  title: "Cookie Policy — Survex",
  description: "How Survex uses cookies to keep you securely signed in.",
};

const LAST_UPDATED = "June 2026";

export default function CookiePolicyPage() {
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
            Cookie Policy
          </h1>
          <p className="text-slate-400 text-base">
            Last updated: {LAST_UPDATED}
          </p>
        </div>
      </section>

      {/* Content */}
      <section className="py-16 sm:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="prose prose-slate max-w-none">

            {/* Intro */}
            <p className="text-lg text-slate-600 leading-relaxed mb-10">
              This Cookie Policy explains what cookies are, which cookies Survex
              uses, and why. We keep this simple because{" "}
              <strong className="text-slate-900">
                Survex only uses cookies that are strictly necessary
              </strong>{" "}
              to operate the platform. We do not use advertising cookies,
              tracking pixels, or third-party analytics. Payments on Survex are
              handled through{" "}
              <strong className="text-slate-900">TradeSafe escrow</strong> —
              TradeSafe processes transactions on their own secure platform and
              may set their own cookies during the payment flow, which are
              governed by TradeSafe&apos;s own cookie and privacy policy.
            </p>

            <hr className="border-slate-200 mb-10" />

            {/* Section 1 */}
            <PolicySection number="1" title="What are cookies?">
              <p>
                Cookies are small text files placed on your device (computer,
                phone, or tablet) by a website when you visit it. They allow the
                website to remember your actions and preferences — such as your
                login state — over a period of time so you don&apos;t have to
                re-enter them every time you visit or navigate between pages.
              </p>
              <p>
                Cookies can be <strong>session cookies</strong> (deleted when
                you close your browser) or <strong>persistent cookies</strong>{" "}
                (stored for a set period). They can also be{" "}
                <strong>first-party</strong> (set by the website you are
                visiting) or <strong>third-party</strong> (set by a different
                domain, often for advertising). Survex only sets first-party
                cookies.
              </p>
            </PolicySection>

            {/* Section 2 */}
            <PolicySection number="2" title="Cookies Survex sets">
              <p>
                Survex sets the following two cookies. Neither contains
                advertising identifiers or is shared with any marketing network.
              </p>

              <CookieTable
                cookies={[
                  {
                    name: "sb-[project]-auth-token",
                    purpose:
                      "Stores your encrypted login session so you remain signed in as you navigate Survex. Contains your user ID and session token — no personally identifiable information is stored in plaintext inside the cookie itself.",
                    duration: "Up to 7 days, refreshed automatically on each visit",
                    type: "Strictly necessary",
                    setBy: "Survex (via Supabase Auth)",
                  },
                  {
                    name: "survex_return_to",
                    purpose:
                      "Temporarily saves the page you were trying to visit before being redirected to complete your profile, so you are returned there immediately afterwards. Contains only a URL path — no personal data.",
                    duration: "1 hour",
                    type: "Strictly necessary / Functional",
                    setBy: "Survex",
                  },
                ]}
              />

              <p className="text-sm text-slate-500 mt-4">
                The session cookie name includes a short project identifier
                unique to Survex&apos;s authentication server. Variants such as{" "}
                <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">
                  sb-[project]-auth-token.0
                </code>{" "}
                and{" "}
                <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">
                  .1
                </code>{" "}
                may appear if the session data is split across multiple cookies
                for technical reasons — they serve the same purpose.
              </p>
            </PolicySection>

            {/* Section 3 */}
            <PolicySection number="3" title="Cookies we do NOT use">
              <p>
                To be completely transparent, the following technologies are{" "}
                <strong>not</strong> present on the Survex platform:
              </p>
              <ul className="space-y-1.5">
                {[
                  "Google Analytics or Google Tag Manager",
                  "Facebook Pixel or any Meta tracking",
                  "Hotjar, FullStory, or any session-recording tools",
                  "HubSpot, Mailchimp, or marketing automation cookies",
                  "Any advertising network cookies",
                  "Any third-party live-chat widgets",
                  "Stripe (Survex uses Peach Payments, which processes on their own domain)",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2 text-slate-600">
                    <span className="text-slate-400 mt-0.5 shrink-0">✕</span>
                    {item}
                  </li>
                ))}
              </ul>
            </PolicySection>

            {/* Section 4 */}
            <PolicySection number="4" title="Why we don't need your consent for these cookies">
              <p>
                Under South African data protection law (POPIA) and broadly
                accepted international standards, cookies that are{" "}
                <strong>strictly necessary</strong> to provide a service you
                have requested do not require opt-in consent. Both cookies
                Survex sets fall into this category:
              </p>
              <ul className="space-y-1.5">
                <li className="flex items-start gap-2 text-slate-600">
                  <span className="text-blue-500 mt-0.5 shrink-0">→</span>
                  The session cookie is required for you to stay logged in. Without
                  it, you would be signed out on every click.
                </li>
                <li className="flex items-start gap-2 text-slate-600">
                  <span className="text-blue-500 mt-0.5 shrink-0">→</span>
                  The return-path cookie is required to fulfil the onboarding
                  redirect you triggered by visiting a listing page before
                  completing your profile.
                </li>
              </ul>
              <p>
                By agreeing to our Terms and Cookie Policy at sign-up, you
                acknowledge these necessary cookies. If in the future we
                introduce any non-essential cookies, we will update this policy
                and obtain your explicit consent before setting them.
              </p>
            </PolicySection>

            {/* Section 5 */}
            <PolicySection number="5" title="Managing and deleting cookies">
              <p>
                You can control and delete cookies through your browser settings.
                Instructions vary by browser:
              </p>
              <ul className="space-y-1 text-slate-600 list-disc list-inside">
                <li>
                  <strong>Chrome:</strong> Settings → Privacy and security →
                  Cookies and other site data
                </li>
                <li>
                  <strong>Firefox:</strong> Settings → Privacy &amp; Security →
                  Cookies and Site Data
                </li>
                <li>
                  <strong>Safari:</strong> Preferences → Privacy → Manage
                  Website Data
                </li>
                <li>
                  <strong>Edge:</strong> Settings → Cookies and site permissions
                </li>
              </ul>
              <p>
                <strong>Please note:</strong> if you block or delete Survex&apos;s
                cookies, you will not be able to stay signed in. Core
                functionality such as placing orders, managing listings, and
                accessing your dashboard will not work without the session
                cookie.
              </p>
            </PolicySection>

            {/* Section 6 */}
            <PolicySection number="6" title="Changes to this policy">
              <p>
                If we introduce new cookies or change how existing ones work, we
                will update this page and revise the &ldquo;Last updated&rdquo;
                date above. If any new cookie is non-essential, we will notify
                you and request your consent before it is set.
              </p>
            </PolicySection>

            {/* Section 7 */}
            <PolicySection number="7" title="Contact us">
              <p>
                If you have questions about this Cookie Policy or how Survex
                handles your data, please see our{" "}
                <Link
                  href="/privacy-policy"
                  className="text-blue-600 hover:text-blue-700 underline underline-offset-2"
                >
                  Privacy Policy
                </Link>{" "}
                or contact us at:{" "}
                <a
                  href="mailto:admin@survex.co.za"
                  className="text-blue-600 hover:text-blue-700 underline underline-offset-2"
                >
                  admin@survex.co.za
                </a>
              </p>
            </PolicySection>

          </div>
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
    <section className="mb-12">
      <h2 className="font-sans text-xl font-bold text-slate-900 mb-4 flex items-center gap-3">
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-blue-50 text-blue-600 text-xs font-bold shrink-0">
          {number}
        </span>
        {title}
      </h2>
      <div className="space-y-4 text-slate-600 leading-relaxed">{children}</div>
    </section>
  );
}

function CookieTable({
  cookies,
}: {
  cookies: {
    name: string;
    purpose: string;
    duration: string;
    type: string;
    setBy: string;
  }[];
}) {
  return (
    <div className="space-y-4 my-6">
      {cookies.map((c) => (
        <div key={c.name} className="rounded-xl border border-slate-200 overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <code className="text-xs bg-white border border-slate-200 px-2 py-0.5 rounded text-slate-700">
                {c.name}
              </code>
              <span className="text-xs text-slate-400 ml-2">{c.setBy}</span>
            </div>
            <span className="inline-block rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-medium text-emerald-700 whitespace-nowrap">
              {c.type}
            </span>
          </div>
          <div className="px-4 py-4 space-y-2">
            <div className="flex gap-3 text-sm">
              <span className="font-medium text-slate-700 shrink-0 w-20">Purpose</span>
              <span className="text-slate-600 leading-relaxed">{c.purpose}</span>
            </div>
            <div className="flex gap-3 text-sm">
              <span className="font-medium text-slate-700 shrink-0 w-20">Duration</span>
              <span className="text-slate-600">{c.duration}</span>
            </div>
          </div>
        </div>
      ))}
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
