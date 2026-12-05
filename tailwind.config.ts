import type { Config } from "tailwindcss";

const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        bg: v("bg"),
        surface: v("surface"),
        line: v("line"),
        fg: v("fg"),
        muted: v("muted"),
        accent: v("accent"),
        accent2: v("accent2"),
        danger: "rgb(239 68 68 / <alpha-value>)",
        ok: "rgb(34 197 94 / <alpha-value>)",
        warn: "rgb(234 179 8 / <alpha-value>)",
      },
      fontFamily: { sans: ["var(--font-cairo)", "system-ui", "sans-serif"] },
      boxShadow: {
        glow: "0 0 24px -4px rgb(var(--accent) / 0.55)",
      },
      keyframes: {
        fadeUp: { "0%": { opacity: "0", transform: "translateY(8px)" }, "100%": { opacity: "1", transform: "none" } },
      },
      animation: { fadeUp: "fadeUp .35s ease-out both" },
    },
  },
  plugins: [],
};
export default config;
