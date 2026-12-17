import { reactRouter } from "@react-router/dev/vite";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";

// Uploads source maps to Sentry so stack traces show real source instead of
// minified output — a no-op without SENTRY_AUTH_TOKEN, same "stays inert
// without a secret" convention as VITE_SENTRY_DSN. The token is build-time
// only (read via loadEnv here, not VITE_-prefixed), so it never ships into
// the client bundle. loadEnv (not process.env) is what actually picks it up
// from .env here — Vite only auto-populates process.env for the client
// build's import.meta.env, not for code running inside this config file.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const sentryAuthToken = env.SENTRY_AUTH_TOKEN;

  return {
    plugins: [
      tailwindcss(),
      reactRouter(),
      sentryVitePlugin({
        org: "bank-master",
        project: "console",
        authToken: sentryAuthToken,
        disable: sentryAuthToken === undefined || sentryAuthToken === "",
        sourcemaps: {
          // Sentry gets them over this upload; the build output doesn't
          // need to also keep serving readable source to anyone with
          // devtools open.
          delete: ["./build/client/assets/**/*.map"],
        },
      }),
    ],
    resolve: {
      tsconfigPaths: true,
    },
    build: {
      sourcemap: true,
    },
  };
});
