import { QueryClient } from "@tanstack/react-query";
import { type AppFailure, isAppFailure } from "./http/app-failure";

/**
 * One client for all server state (ADR-0040's shared vocabulary) — the
 * closest web equivalent to what `Dio` + the `Result<T, AppFailure>`
 * wrapper does on mobile: caching, retries, background refetch, on top
 * of the fetch wrapper from Phase 1 (core/http/client.ts), which already
 * turns a failed request into an `AppFailure`.
 *
 * `core/organizations/active-org.ts` (Phase 2) is deliberately NOT
 * rebuilt on this — it mirrors mobile's `ActiveOrgCubit`, which is
 * itself hand-rolled, not backed by a cache either, and whose
 * once-per-session/never-persisted semantics would fight a generic
 * stale-while-revalidate cache rather than benefit from one.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => isRetryable(error) && failureCount < 2,
    },
  },
});

function isRetryable(error: unknown): boolean {
  if (!isAppFailure(error)) return true;
  const nonRetryable: AppFailure["kind"][] = ["unauthorized", "cancelled"];
  return !nonRetryable.includes(error.kind);
}
