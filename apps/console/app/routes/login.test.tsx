import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import { ToastProvider } from "../components/ui/Toast";
import { serverFailure } from "../core/http/app-failure";
import Login from "./login";

const { signInWithGoogle } = vi.hoisted(() => ({
  signInWithGoogle: vi.fn<() => Promise<{ accountReactivated: boolean }>>(),
}));
vi.mock("../core/auth/auth", () => ({ signInWithGoogle }));

function renderLogin() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <Login />
      </ToastProvider>
    </MemoryRouter>,
  );
}

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router")>()),
  useNavigate: () => navigate,
}));

// Critical flow: the only way into the console. The Google sign-in
// button and its failure path have to keep working or nobody gets past
// this page. (Popup-based, not redirect — redirect's getRedirectResult
// is unreliable on localhost, see core/firebase.ts.)
describe("login route", () => {
  beforeEach(() => {
    signInWithGoogle.mockReset();
    navigate.mockReset();
  });

  it("shows the Google sign-in button", () => {
    renderLogin();

    expect(screen.getByRole("button", { name: "Sign in with Google" })).toBeInTheDocument();
  });

  it("signs in and navigates home when the button is clicked", async () => {
    signInWithGoogle.mockResolvedValue({ accountReactivated: false });
    const user = userEvent.setup();

    renderLogin();

    await user.click(screen.getByRole("button", { name: "Sign in with Google" }));

    expect(signInWithGoogle).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/", { replace: true }));
  });

  it("shows a readable message when sign-in fails, and re-enables the button", async () => {
    signInWithGoogle.mockRejectedValue(serverFailure("Google token rejected"));
    const user = userEvent.setup();

    renderLogin();

    await user.click(screen.getByRole("button", { name: "Sign in with Google" }));

    expect(await screen.findByText("Google token rejected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in with Google" })).not.toBeDisabled();
  });

  // ADR-0042: a login that cancels a pending account deletion (still
  // within its 30-day grace period) tells the user, rather than just
  // silently landing them back on the console as if nothing happened.
  it("tells the user when signing in cancelled a pending account deletion", async () => {
    signInWithGoogle.mockResolvedValue({ accountReactivated: true });
    const user = userEvent.setup();

    renderLogin();

    await user.click(screen.getByRole("button", { name: "Sign in with Google" }));

    expect(
      await screen.findByText("Welcome back — your account deletion was cancelled."),
    ).toBeInTheDocument();
  });
});
