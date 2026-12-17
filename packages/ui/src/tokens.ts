/**
 * TS mirror of tokens.css, for code that needs a token's raw value (not
 * just the CSS custom property) — e.g. a Leaflet marker color, a chart
 * color scale. Keep these two files in sync by hand; there is no
 * generator for this small a set yet.
 */
export const colors = {
  bg: "#f4f5f7",
  surface: "#ffffff",
  fg: "#1c1c1e",
  muted: "#6b6b72",
  border: "#e3e4e8",

  primary: "#2a5fd9",
  primaryHover: "#1e46a8",
  primaryFg: "#ffffff",

  accent: "#f2a33c",
  accentFg: "#1c1c1e",

  success: "#2e9e63",
  successFg: "#ffffff",
  warning: "#f2a33c",
  warningFg: "#1c1c1e",
  danger: "#e24c4b",
  dangerFg: "#ffffff",
} as const;

export const radius = {
  sm: "0.375rem",
  md: "0.625rem",
  lg: "0.875rem",
  xl: "1rem",
} as const;
