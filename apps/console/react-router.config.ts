import type { Config } from "@react-router/dev/config";

export default {
  // Plain client SPA, not SSR (ADR-0038) — the console has no backend of
  // its own and nothing here needs server rendering.
  ssr: false,
} satisfies Config;
