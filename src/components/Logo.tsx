// OMNI EXPRESS logomark — an "O" ring with an express arrow driving through it.
// Stroke uses currentColor, so it is ink in light mode and light in dark mode.
export function Logo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      role="img"
      aria-label="OMNI EXPRESS"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="square"
      strokeLinejoin="miter"
    >
      <title>OMNI EXPRESS</title>
      <circle cx="16" cy="16" r="11.5" />
      <path d="M9.5 16h9.5" />
      <path d="M15.5 11.5 20 16l-4.5 4.5" />
    </svg>
  );
}
