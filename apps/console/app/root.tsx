import { QueryClientProvider } from "@tanstack/react-query";
import { Analytics } from "@vercel/analytics/react";
import { useEffect } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
} from "react-router";

import { ToastProvider } from "./components/ui/Toast";
import i18n from "./core/i18n/i18n";
import { initAnalytics, trackPageView } from "./core/monitoring/analytics";
import { captureException, initSentry } from "./core/monitoring/sentry";
import { queryClient } from "./core/query-client";
import type { Route } from "./+types/root";
import "./app.css";

// As early as possible — before any component renders, so a crash during
// the very first render is still reported. No-ops until VITE_SENTRY_DSN
// is set (see core/monitoring/sentry.ts).
initSentry();

// Also as early as possible. No-ops until VITE_FIREBASE_MEASUREMENT_ID is
// set (see core/monitoring/analytics.ts) — async only because of its own
// isSupported() check, nothing here needs to await it.
void initAnalytics();

export const links: Route.LinksFunction = () => [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap",
  },
];

// Applies a previously-chosen (or OS-default) theme before first paint —
// inline and synchronous, so the page never flashes light before dark-mode
// JS catches up. Kept to a tiny static string, no user input involved.
const noFlashThemeScript = `(function(){try{var t=localStorage.getItem("nodora:theme");var dark=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",dark);}catch(e){}})();`;

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* ADR-0045: the console is entirely behind login and has nothing
            to rank for — blanket noindex, paired with public/robots.txt's
            own disallow-all. */}
        <meta name="robots" content="noindex, nofollow" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/site.webmanifest" />
        <Meta />
        <Links />
        <script dangerouslySetInnerHTML={{ __html: noFlashThemeScript }} />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
        <Analytics />
      </body>
    </html>
  );
}

export default function App() {
  // Keeps <html lang> truthful for assistive tech/SEO as the user's
  // language choice changes client-side — root.tsx's own <html> is static
  // JSX, so this is the one place that can still react to it.
  useEffect(() => {
    document.documentElement.lang = i18n.language;
    i18n.on("languageChanged", (lng) => {
      document.documentElement.lang = lng;
    });
  }, []);

  // Analytics only auto-logs the very first page_view (initAnalytics'
  // own comment) — this is what makes every later client-side route
  // change show up too.
  const location = useLocation();
  useEffect(() => {
    trackPageView(location.pathname + location.search);
  }, [location.pathname, location.search]);

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <Outlet />
      </ToastProvider>
    </QueryClientProvider>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Oops!";
  let details = "An unexpected error occurred.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error";
    details =
      error.status === 404
        ? "The requested page could not be found."
        : error.statusText || details;
  } else {
    if (error instanceof Error) captureException(error);
    if (import.meta.env.DEV && error && error instanceof Error) {
      details = error.message;
      stack = error.stack;
    }
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
