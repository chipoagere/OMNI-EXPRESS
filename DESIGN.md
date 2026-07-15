# Design

Visual system for OMNI EXPRESS: strict neutral grays (chroma 0), sharp corners,
OKLCH throughout. The interface is monochrome; the only hues on screen are the
three status colors, reserved for transaction state. Interactive primitives are
built on Base UI (`@base-ui/react`) for accessibility.

## Theme

Light by default (a back-office runs under office light and needs calm, legible
density); dark mode is a first-class toggle for low-light shifts. Color strategy is
**Restrained, neutral-only**: true grays carry every surface; the "accent" is ink
(near-black in light, near-white in dark), used for primary actions, current
selection and focus. Status hues (success / warning / danger) are reserved for
transaction state and are deliberately desaturated.

## Color (OKLCH)

Light:
- `--bg` `oklch(0.975 0 0)` — neutral off-white page
- `--surface` `oklch(1 0 0)` — white cards
- `--surface-2` `oklch(0.955 0 0)` — gray (sidebar, headers, panels)
- `--fg` `oklch(0.205 0 0)` — near-black ink
- `--muted` `oklch(0.44 0 0)` — secondary text (≥4.5:1 on bg and surface)
- `--border` `oklch(0.898 0 0)`
- `--accent` `oklch(0.205 0 0)` — ink; `--accent-fg` white
- `--success` `oklch(0.55 0.1 155)` · `--warning` `oklch(0.6 0.11 80)` · `--danger` `oklch(0.54 0.16 25)`

Dark:
- `--bg` `oklch(0.185 0 0)` charcoal · `--surface` `0.225` · `--surface-2` `0.26`
- `--fg` `oklch(0.93 0 0)` · `--muted` `oklch(0.715 0 0)` · `--border` `oklch(0.33 0 0)`
- `--accent` `oklch(0.93 0 0)` near-white (primary actions invert) · status hues brightened one step.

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
