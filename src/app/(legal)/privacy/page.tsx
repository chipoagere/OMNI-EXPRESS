import type { Metadata } from "next";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = { title: "Privacy Policy" };

// Plain-language privacy policy describing what THIS app actually collects.
// It is a working template: have a Zimbabwean lawyer review it before going
// live, and fill in the contact details in Settings/below.
export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const name = (await getSettings()).businessName || "OMNI EXPRESS";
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
      <h1 className="text-3xl font-semibold tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted">Last updated: {updated}</p>

      <div className="mt-6 border border-border bg-surface-2 p-4 text-sm text-muted">
        This policy is written in plain language on purpose: it describes exactly what
        the {name} system collects and why, with nothing hidden in jargon. Before public
        launch it should be reviewed by a lawyer familiar with Zimbabwe&apos;s Data
        Protection Act [Chapter 11:12].
      </div>

      <S title="1. Who we are">
        <p>
          {name} operates a cash deposit and collection service across physical branches.
          This system is the ledger that records those transactions. It is operated by{" "}
          {name} on its own server; your data is not hosted with a third-party analytics
          or advertising company.
        </p>
      </S>

      <S title="2. What we collect, and why">
        <p>
          <strong>Staff accounts (clerks, managers, the owner):</strong> full name, email
          address, WhatsApp number, national ID number, and a password (stored only as a
          secure hash — we cannot read it). If you register a passkey/fingerprint, we
          store only the public key; your biometric data never leaves your device.
        </p>
        <p>
          <strong>Customers:</strong> the name given with a deposit or collection, and the
          transaction itself (amount, branch, date, who collected). If a customer provides
          a phone number or national ID for verification, that is stored with their record.
        </p>
        <p>
          <strong>WhatsApp messages:</strong> when an agent texts a transaction to the{" "}
          {name} number, we keep the sender&apos;s number and the message text, because
          that message is the source record of the transaction.
        </p>
        <p>
          <strong>ID photos (optional):</strong> when a collection is verified by ID scan,
          the photo is read once to match the name and ID number, and the match result is
          stored. See section 4 for how the reading works.
        </p>
        <p>We collect nothing else. No location tracking, no advertising identifiers, no analytics.</p>
      </S>

      <S title="3. What we use it for">
        <p>
          One purpose: running an accountable money ledger. Names and amounts make the
          books balance; national IDs and verification steps ensure money is only released
          to the right person; WhatsApp numbers route each text to the right branch and
          stop unknown numbers from creating transactions.
        </p>
      </S>

      <S title="4. AI processing">
        <p>
          Two features send data to our AI provider (OpenRouter) for processing: the text
          of transaction messages (to read the branch, name and amount) and ID photos
          during an ID-scan verification (to read the document). This data is sent solely
          to be read and is not used by us for anything else. If you prefer no AI
          processing, the system works without it: messages are read by built-in rules and
          IDs are checked manually by staff.
        </p>
      </S>

      <S title="5. Cookies">
        <p>
          We use <strong>exactly one cookie</strong>: <code>omni_session</code>, which
          keeps you signed in. It is essential for the service to work, is never used for
          tracking or advertising, and expires automatically. There are no third-party
          cookies. Because it is strictly necessary, it is set when you sign in.
        </p>
      </S>

      <S title="6. Who we share data with">
        <p>
          We do not sell or rent data — to anyone, ever. Data leaves our server in only
          three cases: message text and ID photos to the AI provider (section 4); messages
          you send and receive naturally pass through WhatsApp (Meta) as the carrier; and
          disclosure where the law requires it (for example to the Reserve Bank of
          Zimbabwe or law enforcement under a lawful order).
        </p>
      </S>

      <S title="7. How it is protected">
        <p>
          Passwords are hashed, never stored in plain text. Money is only released after a
          human verification step. Only WhatsApp numbers registered to a branch can create
          transactions. Access to dashboards requires a signed-in account, and roles limit
          what each person sees. The server is operated over HTTPS.
        </p>
      </S>

      <S title="8. How long we keep it">
        <p>
          Transaction records are business and regulatory records and are kept for as long
          as the business is required to keep its books. Staff account details are kept
          while the account is active and removed on request after departure, except where
          they form part of the transaction record.
        </p>
      </S>

      <S title="9. Your rights">
        <p>
          Under Zimbabwe&apos;s Data Protection Act [Chapter 11:12] you may ask us what
          data we hold about you, ask for corrections, and ask for deletion of data we are
          not legally required to keep. Ask at any branch or contact the manager. If you
          are not satisfied, you may complain to the Postal and Telecommunications
          Regulatory Authority of Zimbabwe (POTRAZ), the data protection authority.
        </p>
      </S>

      <S title="10. Changes and contact">
        <p>
          If this policy changes, the date at the top changes and staff are told directly.
          Questions: speak to any branch or the {name} manager on the number posted at
          your branch.
        </p>
      </S>
    </article>
  );
}
