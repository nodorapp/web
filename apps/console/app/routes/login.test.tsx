import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import { serverFailure } from "../core/http/app-failure";
import Login from "./login";

const { beginGoogleSignIn, completeSignInAfterRedirect } = vi.hoisted(() => ({
  beginGoogleSignIn: vi.fn(),
  completeSignInAfterRedirect: vi.fn<() => Promise<boolean>>(),
}));
vi.mock("../core/auth/auth", () => ({ beginGoogleSignIn, completeSignInAfterRedirect }));

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router")>()),
  useNavigate: () => navigate,
}));

// Critical flow: the only way into the console. Google redirect
// completion, the plain sign-in button, and the failure path all have to
// keep working or nobody gets past this page.
describe("login route", () => {
  beforeEach(() => {
    beginGoogleSignIn.mockReset();
    completeSignInAfterRedirect.mockReset();
    navigate.mockReset();
  });

  it("shows the Google sign-in button once there's no pending redirect to complete", async () => {
    completeSignInAfterRedirect.mockResolvedValue(false);

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );

    expect(screen.getByText("Signing in…")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Sign in with Google" })).toBeInTheDocument();
  });

  it("starts the Google redirect when the button is clicked", async () => {
    completeSignInAfterRedirect.mockResolvedValue(false);
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole("button", { name: "Sign in with Google" }));
    expect(beginGoogleSignIn).toHaveBeenCalledTimes(1);
  });

  it("navigates home once a pending Google redirect completes sign-in", async () => {
    completeSignInAfterRedirect.mockResolvedValue(true);

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );

    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/", { replace: true }));
  });

  it("shows a readable message when completing sign-in fails", async () => {
    completeSignInAfterRedirect.mockRejectedValue(serverFailure("Google token rejected"));

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Google token rejected")).toBeInTheDocument();
  });
});
