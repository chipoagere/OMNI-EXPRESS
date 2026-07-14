# Design

Visual system for OMNI EXPRESS. Adopted from the Quorin house style (shared token
architecture) so the two products read as one family: warm cream neutrals, a single
amber accent reserved for state, sharp corners, OKLCH throughout.

## Theme

Light by default (a back-office runs under office light and needs calm, legible
density); dark mode is a first-class toggle for low-light shifts. Color strategy is
**Restrained**: tinted warm neutrals carry the surface, amber is the only accent and
appears solely on state (current selection, focus, primary action, live indicator).
Status hues (success / warning / danger) are reserved for transaction state.

## Color (OKLCH)

Light:
- `--bg` `oklch(0.986 0.013 95)` — warm cream page
- `--surface` `oklch(0.999 0.005 95)` — warm white cards
- `--surface-2` `oklch(0.968 0.013 92)` — deeper cream (sidebar, headers, panels)
- `--fg` `oklch(0.23 0.006 75)` — warm near-black ink
- `--muted` `oklch(0.47 0.012 75)` — secondary text
- `--border` `oklch(0.9 0.012 92)`
- `--accent` `oklch(0.78 0.15 70)` — amber; `--accent-fg` near-black
- `--success` `oklch(0.6 0.13 152)` · `--warning` `oklch(0.72 0.14 75)` · `--danger` `oklch(0.58 0.2 25)`

Dark:
- `--bg` `oklch(0.2 0.006 75)` warm charcoal · `--surface` `0.235` · `--surface-2` `0.27`
- `--fg` `oklch(0.95 0.01 90)` · `--muted` `oklch(0.72 0.012 85)` · `--border` `oklch(0.32 0.009 75)`
- `--accent` `oklch(0.8 0.15 70)` amber · status hues brightened one step.

Semantic mapping: cash-in reads success-green, cash-out reads danger-red, hand-offs
read muted, Flagged reads danger, Pending reads warning/amber, Verified reads success.
Backgrounds use `/10–/15` alpha tints of the hue; text uses the solid hue.

## Typography

- **Body / UI:** Geist Sans (`--font-geist-sans`). One family carries labels, data, body.
- **Display (headings):** Bricolage Grotesque (`--font-display`), weights 500/600/700,
  letter-spacing −0.025em on h1–h3, `text-wrap: balance`.
- **Mono:** Geist Mono for IDs and where alignment must be exact.
- Numbers always `tabular-nums`. Fixed rem scale for UI (no fluid headings inside the
  app shell); the marketing/login surface may use the fluid `--step-*` scale.

## Components

Sharp corners everywhere (`rounded-none`; `border-radius: 0`). One button shape with a
full state vocabulary (default/hover/focus/active/disabled/loading) and variants
primary / secondary / ghost / danger. Cards are `border border-border bg-surface
shadow-sm`, no nesting. Inputs share one focus treatment (`focus:border-accent` + the
global 2px amber focus ring). Badges are flat tint + solid-hue text, uppercase ≤ 2 words.
Tables are dense, tabular, sticky-header, zebra-free; row tint encodes state.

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
