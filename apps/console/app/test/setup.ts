import { cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";

// A component test renders e.g. <Login/> directly, never through
// root.tsx (which is where this same import runs for the real app) — so
// without it here, react-i18next's useTranslation() would have no
// i18next instance registered yet.
import "../core/i18n/i18n";

afterEach(cleanup);
