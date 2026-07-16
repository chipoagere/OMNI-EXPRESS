# Design

Visual system for OMNI EXPRESS: warm gallery neutrals (ecru, bone, warm
charcoal) with **one accent** — a muted tobacco umber — and nothing else.
Maison-Margiela-quiet: sharp corners, hairline borders, uppercase micro-labels,
generous whitespace, OKLCH throughout. There are **no status hues**
(no green/amber/red anywhere): state is carried by typography and containment.
Interactive primitives are built on Base UI (`@base-ui/react`) for accessibility.

## Theme

Light by default (a back-office runs under office light and needs calm, legible
density); dark mode is a first-class toggle for low-light shifts. Color strategy:
warm neutrals carry every surface; **primary actions are ink** (black chip on
bone); the **accent (tobacco umber)** is reserved for emphasis — money leaving
(collections/pay-outs), flags, focus, the active nav item, errors. One accent,
used sparingly, so it still means something.

## Color (OKLCH)

Light:
- `--bg` `oklch(0.972 0.005 85)` — ecru, warm gallery white
- `--surface` `oklch(0.988 0.003 85)` — bone-white cards
- `--surface-2` `oklch(0.951 0.006 85)` — warm panels (sidebar, headers)
- `--fg` `oklch(0.215 0.008 75)` — warm near-black ink
- `--muted` `oklch(0.46 0.01 75)` — secondary text (≥4.5:1 on bg and surface)
- `--border` `oklch(0.895 0.008 80)`
- `--accent` `oklch(0.45 0.062 60)` — tobacco umber; `--accent-fg` bone

Dark:
- `--bg` `oklch(0.192 0.006 75)` warm charcoal · `--surface` `0.228` · `--surface-2` `0.263`
- `--fg` `oklch(0.928 0.005 85)` · `--muted` `oklch(0.705 0.008 80)` · `--border` `oklch(0.332 0.007 75)`
- `--accent` `oklch(0.775 0.055 70)` — lifted umber for dark surfaces.

Semantic mapping (monochrome): deposits/cash-in read ink, collections/cash-out
read accent, transfers read muted. **Verified** = quiet muted chip; **Pending** =
outlined chip (unresolved); **Flagged** = solid-ink chip — the loudest mark in
the system. Row washes: flagged rows get a 7% accent wash, pending rows a 3% ink
wash. Charts use ink vs accent for in vs out.

## Typography

- **Body / UI:** Geist Sans (`--font-geist-sans`). One family carries labels, data, body.
- **Display (headings):** Bricolage Grotesque (`--font-display`), weights 500/600/700,
  letter-spacing −0.025em on h1–h3, `text-wrap: balance`.
- **Mono:** Geist Mono for IDs and where alignment must be exact.
- Numbers always `tabular-nums`. Fixed rem scale for UI (no fluid headings inside the
  app shell); the marketing/login surface may use the fluid `--step-*` scale.

## Components

Sharp corners everywhere (`rounded-none`; `border-radius: 0`). One button shape —
uppercase micro-type with wide tracking — with a full state vocabulary
(default/hover/focus/active/disabled/loading) and variants primary (ink) /
secondary / ghost / danger (accent, for destructive moments). Cards are `border
border-border bg-surface shadow-sm`, no nesting; card titles are quiet uppercase
micro-labels. Inputs share one focus treatment (`focus:border-accent` + the
global 2px accent focus ring). Badge tones: muted / outline / ink / accent,
uppercase ≤ 2 words. Tables are dense, tabular, sticky-header, zebra-free; row
wash encodes state.

## Layout

App shell = fixed collapsible left rail (`--rail-w` 16rem / 4.25rem collapsed, driven by
a pre-paint `data-sidebar` attribute) on `--surface-2`, with the main content offset by
the rail width; on mobile the rail becomes a slide-in drawer behind a top bar. Content is
max-width capped and generously padded. Responsive behavior is structural (rail collapse,
table horizontal scroll), not fluid type.

## Motion

150–250ms, `--ease-out` = `cubic-bezier(0.16, 1, 0.3, 1)`. Motion conveys state only:
pressable `scale(0.97)` on active, `q-rise` entrance for lists, the sidebar active-item
pill (motion layoutId), drawer slide. Every animation has a `prefers-reduced-motion`
fallback. No page-load choreography.
