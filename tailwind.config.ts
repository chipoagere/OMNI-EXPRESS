import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Warm near-black brand ink for primary buttons / logomark.
        brand: {
          DEFAULT: "#1f1d1a",
          dark: "#000000",
          light: "#78736b",
        },
        // Neutral graphite dark-surface scale (accent carries the warmth).
        ink: {
          950: "#0c0d11",
          900: "#131519",
          800: "#1c1f25",
          700: "#282c34",
        },
        // Semantic tokens driven by CSS variables (see globals.css).
        bg: "var(--bg)",
        surface: "var(--surface)",
        "surface-2": "var(--surface-2)",
        fg: "var(--fg)",
        muted: "var(--muted)",
        border: "var(--border)",
        accent: { DEFAULT: "var(--accent)", fg: "var(--accent-fg)" },
        success: "var(--success)",
        warning: "var(--warning)",
        danger: "var(--danger)",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
        display: ["var(--font-display)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        sm: "0 1px 2px 0 rgb(20 24 33 / 0.05)",
        DEFAULT: "0 1px 2px 0 rgb(20 24 33 / 0.06), 0 1px 3px 0 rgb(20 24 33 / 0.05)",
        md: "0 4px 12px -2px rgb(20 24 33 / 0.10)",
        lg: "0 12px 32px -8px rgb(20 24 33 / 0.18)",
      },
      transitionTimingFunction: {
        "out-quart": "cubic-bezier(0.25, 1, 0.5, 1)",
        "out-expo": "cubic-bezier(0.16, 1, 0.3, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
