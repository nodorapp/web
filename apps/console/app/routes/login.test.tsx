import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import { serverFailure } from "../core/http/app-failure";
import Login from "./login";

const { signInWithGoogle } = vi.hoisted(() => ({
  signInWithGoogle: vi.fn<() => Promise<void>>(),
}));
vi.mock("../core/auth/auth", () => ({ signInWithGoogle }));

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
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );

    expect(screen.getByRole("button", { name: "Sign in with Google" })).toBeInTheDocument();
  });

  it("signs in and navigates home when the button is clicked", async () => {
    signInWithGoogle.mockResolvedValue(undefined);
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Sign in with Google" }));

    expect(signInWithGoogle).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/", { replace: true }));
  });

  it("shows a readable message when sign-in fails, and re-enables the button", async () => {
    signInWithGoogle.mockRejectedValue(serverFailure("Google token rejected"));
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Sign in with Google" }));

    expect(await screen.findByText("Google token rejected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in with Google" })).not.toBeDisabled();
  });
});
