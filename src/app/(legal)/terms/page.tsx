import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = { title: "Terms of Service" };

// Plain-language terms for the service. A working template: have a Zimbabwean
// lawyer review it before public launch.
export const dynamic = "force-dynamic";

export default async function TermsPage() {
  const s = await getSettings();
  const name = s.businessName || "OMNI EXPRESS";
  const updated = "15 July 2026";

  const S = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section className="mt-8">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <div className="mt-2 space-y-3 text-sm leading-relaxed text-muted [&_strong]:text-fg">
        {children}
      </div>
    </section>
  );

  return (
    <article>
      <h1 className="text-3xl font-semibold tracking-tight">Terms of Service</h1>
      <p className="mt-2 text-sm text-muted">Last updated: {updated}</p>

      <div className="mt-6 border border-border bg-surface-2 p-4 text-sm text-muted">
        These terms are a working template written in plain language. Before public
        launch they should be reviewed by a lawyer, including licensing obligations for
        money-transfer services in Zimbabwe.
      </div>

      <S title="1. The service">
        <p>
          {name} accepts cash deposits at its branches and pays them out, to the customer
          or someone the customer sends, at any branch. Every movement is recorded in one
          ledger. A deposit creates a balance; a collection reduces it. Money is held by{" "}
          {name}, not by an individual agent.
        </p>
      </S>

      <S title="2. Fees">
        <p>
          A flat service fee is kept from each deposit. The current fee is shown in the
          app and posted at each branch. The fee is taken once, at deposit; collections
          are free.
        </p>
      </S>

      <S title="3. Receipts and verification">
        <p>
          Every deposit produces a receipt showing the amount, fee and remaining balance —{" "}
          <strong>keep it</strong>. Money is only released after a verification step
          (password, passkey, or ID check). Staff may ask the collector for national ID.
          If a collection is made by someone the customer sent, the customer remains
          responsible for who they send.
        </p>
      </S>

      <S title="4. Staff accounts">
        <p>
          Staff accounts are personal: never share a password or verify a transaction for
          someone else. Transactions texted from a registered WhatsApp number are treated
          as sent by the person that number belongs to. Report a lost phone or suspected
          account misuse to a manager immediately so the number can be removed.
        </p>
      </S>

      <S title="5. Acceptable use">
        <p>
          The service must not be used for fraud, money laundering, or moving money for a
          third party in a way that hides its origin. Unusually large or irregular
          transactions are automatically flagged and may be held until reviewed. {name}{" "}
          may refuse a transaction and report where the law requires.
        </p>
      </S>

      <S title="6. Mistakes and disputes">
        <p>
          Tell a branch about a wrong entry as soon as you notice it; the ledger keeps
          every entry with the exact time and source message, which makes honest mistakes
          straightforward to trace and correct. Disputed collections are checked against
          the verification record.
        </p>
      </S>

      <S title="7. Liability">
        <p>
          {name} is responsible for money it has accepted and recorded, up to the recorded
          balance. It is not responsible for losses caused by a customer sharing their
          receipt or sending an untrustworthy collector, or by events beyond its control.
          Nothing here removes rights that Zimbabwean law grants and does not allow to be
          waived.
        </p>
      </S>

      <S title="8. Privacy">
        <p>
          What we collect and why is described in the{" "}
          <Link href="/privacy" className="font-medium text-fg underline underline-offset-4">
            Privacy Policy
          </Link>
          , which is part of these terms.
        </p>
      </S>

      <S title="9. Changes, termination and law">
        <p>
          {name} may update these terms; the date above changes and notices are posted at
          branches. Accounts that break these terms may be suspended. These terms are
          governed by the laws of Zimbabwe.
        </p>
      </S>
    </article>
  );
}
