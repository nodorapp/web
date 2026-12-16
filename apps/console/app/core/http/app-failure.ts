/**
 * Mirrors mobile's `AppFailure` sealed class (ADR-0040's shared vocabulary)
 * — same five cases, same meaning. Thrown by the fetch wrapper
 * (./client.ts), never a raw Error, so callers can switch on `kind`.
 */
export type AppFailure =
  | { kind: "connection" }
  | { kind: "server"; message: string }
  | { kind: "timeout" }
  | { kind: "unauthorized"; message: string }
  | { kind: "cancelled" };

export function connectionFailure(): AppFailure {
  return { kind: "connection" };
}

export function serverFailure(message: string): AppFailure {
  return { kind: "server", message };
}

export function timeoutFailure(): AppFailure {
  return { kind: "timeout" };
}

export function unauthorizedFailure(message: string): AppFailure {
  return { kind: "unauthorized", message };
}

export function cancelledFailure(): AppFailure {
  return { kind: "cancelled" };
}

export function isAppFailure(error: unknown): error is AppFailure {
  return (
    typeof error === "object" &&
    error !== null &&
    "kind" in error &&
    typeof (error as { kind: unknown }).kind === "string"
  );
}

/** A plain-language message for an `AppFailure`, for an error state in the UI. */
export function describeFailure(failure: AppFailure): string {
  switch (failure.kind) {
    case "connection":
      return "No connection — check your network and try again.";
    case "timeout":
      return "The request timed out — try again.";
    case "unauthorized":
      return failure.message;
    case "server":
      return failure.message;
    case "cancelled":
      return "Cancelled.";
  }
}
