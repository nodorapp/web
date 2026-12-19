import { cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";

// A component test renders e.g. <Login/> directly, never through
// root.tsx (which is where this same import runs for the real app) — so
// without it here, react-i18next's useTranslation() would have no
// i18next instance registered yet.
import "../core/i18n/i18n";

afterEach(cleanup);

// jsdom doesn't implement <dialog>'s imperative API (used by
// ConfirmDialog) — stub it so showModal()/close() just toggle the
// `open` attribute the way a real browser's dialog would.
if (typeof HTMLDialogElement !== "undefined") {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
}
