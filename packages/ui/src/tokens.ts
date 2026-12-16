/**
 * TS mirror of tokens.css, for code that needs a token's value (not just
 * the CSS custom property) — e.g. a chart color scale. Keep these two
 * files in sync by hand; there is no generator for this small a set yet.
 */
export const colors = {
  bg: "#ffffff",
  fg: "#0f172a",
  primary: "#2563eb",
  primaryFg: "#ffffff",
  muted: "#64748b",
  border: "#e2e8f0",
  danger: "#dc2626",
} as const;

export const space = {
  1: "0.25rem",
  2: "0.5rem",
  3: "0.75rem",
  4: "1rem",
  6: "1.5rem",
  8: "2rem",
} as const;

export const radius = {
  sm: "0.25rem",
  md: "0.5rem",
  lg: "0.75rem",
} as const;
