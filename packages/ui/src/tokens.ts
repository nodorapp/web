/**
 * TS mirror of tokens.css, for code that needs a token's raw value (not
 * just the CSS custom property) — e.g. a Leaflet marker color, a chart
 * color scale. Keep these two files in sync by hand; there is no
 * generator for this small a set yet.
 */
export const colors = {
  light: {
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
    warningInk: "#8a5a16",
    danger: "#e24c4b",
    dangerFg: "#ffffff",
  },
  dark: {
    bg: "#000000",
    surface: "#1c1c1e",
    fg: "#f2f2f7",
    muted: "#9a9aa1",
    border: "#38383a",

    primary: "#5c8dff",
    primaryHover: "#8fb0ff",
    primaryFg: "#ffffff",

    accent: "#ffb454",
    accentFg: "#1c1c1e",

    success: "#4cc185",
    successFg: "#0a0a0a",
    warning: "#ffb454",
    warningFg: "#1c1c1e",
    warningInk: "#ffdfae",
    danger: "#ff6b66",
    dangerFg: "#0a0a0a",
  },
} as const;

export const radius = {
  sm: "0.375rem",
  md: "0.625rem",
  lg: "0.875rem",
  xl: "1rem",
} as const;
