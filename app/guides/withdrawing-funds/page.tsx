// app/guides/withdrawing-funds/page.tsx
import { Guide, Step, Note, Shot } from "../_components/guide";

export const metadata = {
  title: "Withdrawing funds — Survex",
  description:
    "How to withdraw money from your Finances tab — income for businesses, refunds for customers — including bank details and the withdrawal fee.",
};

export default function WithdrawingFundsGuide() {
  return (
    <Guide
      eyebrow="For buyers & sellers · Finances"
      title="Withdrawing funds"
      intro={
        <>
          The Finances tab is where your money leaves Survex — income from
          sales if you&apos;re a business, or refunds if you&apos;re a
          customer. This guide covers what you need in place before a
          withdrawal will work, and what to expect once you submit one.
        </>
      }
    >
      <Step n={1} title="Find your balance">
        <p>
          Open <strong>Finances</strong> from your dashboard. Your available
          balance is shown at the top of the page — this is the amount you
          can withdraw right now.
        </p>
        <Shot
          id="withdraw-01-guide-link"
          route="/dashboard/finances"
          state="business finances page, balance card visible"
          as="seller"
          caption="The Finances page, with the balance shown at the top."
        />
      </Step>

      <Step n={2} title="Add your bank account details first">
        <p>
          Before you can withdraw, fill in the <strong>Update Account
          Details</strong> form with your name, account number, account
          type, and bank. Without these saved, a withdrawal will fail.
        </p>
        <Shot
          id="withdraw-02-account-details"
          route="/dashboard/finances"
          state="update account details form, bank dropdown open"
          as="seller"
          caption="The Update Account Details form with the bank dropdown open."
        />
      </Step>

      <Step n={3} title="Know the withdrawal fee">
        <p>
          Every withdrawal costs a flat <strong>R5.75</strong> fee, deducted
          from the amount you withdraw. Because the fee is charged per
          withdrawal — not per Rand — you keep more of your money by
          withdrawing your full balance in one go rather than splitting it
          into several smaller withdrawals.
        </p>
        <Note>
          Example: withdrawing R500 once costs you R5.75 in total fees.
          Withdrawing R250 twice costs R11.50 — double the fee for the same
          amount of money.
        </Note>
      </Step>

      <Step n={4} title="Submit a withdrawal">
        <p>
          Enter an amount in the <strong>Withdraw Funds</strong> card and
          confirm. The request is sent straight to TradeSafe, and the page
          will confirm once it&apos;s been submitted.
        </p>
        <Shot
          id="withdraw-03-withdraw-form"
          route="/dashboard/finances"
          state="withdraw funds form, amount entered"
          as="seller"
          caption="The Withdraw Funds card with an amount entered."
        />
        <Shot
          id="withdraw-04-confirmation"
          route="/dashboard/finances"
          state="withdraw funds form, success message shown"
          as="seller"
          caption="The confirmation message after a withdrawal is submitted."
        />
      </Step>

      <Step n={5} title="Check your email">
        <p>
          You&apos;ll receive an email confirming the withdrawal, the fee
          charged, and the amount you&apos;ll receive after the fee.
        </p>
        <Shot
          id="withdraw-05-email"
          route="email"
          state="withdrawal-completed email"
          as="seller"
          caption="The withdrawal confirmation email."
        />
      </Step>
    </Guide>
  );
}
