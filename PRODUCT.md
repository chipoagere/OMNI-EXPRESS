# Product

## Register

product

## Users

Three distinct account types, each with its own login and dashboard:

- **Field agents (USER).** People running physical cash-in / cash-out points. They link their WhatsApp number to an OMNI account (bound to their national ID and email). Transactions they announce in WhatsApp field groups arrive in their dashboard as pending entries. Their job on any screen: confirm the money they actually handled, and clear each pending transaction through a verification step (password, passkey/biometric, or document scan) at the moment of collection.
- **Managers (SUPER ADMIN).** The all-seeing operational eye. They watch the whole ledger across every agent, filter by agent / date / verification state, export records, and lean on AI to flag suspicious behavior, balance the sheets, and read the float in real time.
- **Executives (SUPER SUPER ADMIN).** Organisation leadership. They read reports over the entire transaction history: aggregate volume, transaction mix, flag rates, and an AI-written performance summary. Reporting, not operations.

## Product Purpose

OMNI EXPRESS turns informal WhatsApp-group cash-in / cash-out coordination into an accountable liquidity network. The core problem it solves: money moves through field agents on the strength of chat messages, with no verification, no shared ledger, and no fraud control. OMNI ingests those messages as structured transactions, forces per-transaction verification before money is released, and gives managers and executives a single reconciled view with AI oversight. Success looks like: every dollar that moves is attributable to a verified individual, the branch float never silently goes negative, and suspicious activity is surfaced the moment it happens.

## Brand Personality

Trustworthy, exact, and calm under high volume. The voice of a payments back office that never loses a cent: precise numbers, plain labels, no theatrics. Three words: accountable, precise, unflashy. The interface should make an operator feel the system is watching the money as carefully as they are.

## Anti-references

- Consumer neobank gloss (rounded gradient cards, confetti, mascot energy). This is an operations tool, not a lifestyle app.
- Crypto-dashboard maximalism (neon on black, glowing candlesticks, dense sparkline soup).
- Generic SaaS-cream landing-page aesthetic applied to a working data surface.
- Anything that hides the numbers behind decoration.

## Design Principles

1. **The money is the interface.** Numbers are first-class: tabular, aligned, never decorative. Every figure ties to a running balance you can trace.
2. **Verification is a wall, not a suggestion.** Unverified money reads as unfinished. The path from pending to verified is always obvious and always gated.
3. **One vocabulary across three roles.** A badge, a button, a table row mean the same thing whether an agent, a manager, or an executive is looking. Trust comes from consistency.
4. **AI advises, the ledger decides.** AI flags and summaries are labelled as such and always degrade gracefully to deterministic rules; the books remain the source of truth.
5. **Density without noise.** Managers scan hundreds of rows. Earn that with alignment, restraint, and one amber accent used only for state, never flair.

## Accessibility & Inclusion

- Target WCAG 2.1 AA: body text ≥ 4.5:1, large text/UI ≥ 3:1, verified against the warm-neutral token ramps in both light and dark.
- Full keyboard reach and a single visible focus ring (2px amber, 2px offset) on every interactive control.
- State never encoded by color alone: status carries a text label (Pending / Verified / Flagged) alongside its tint.
- `prefers-reduced-motion` honored on every transition and entrance.
