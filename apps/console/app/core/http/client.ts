import { getAccessToken, getRefreshToken } from "../auth/token-store";
import { clearSession, setAuthenticated } from "../auth/session";
import {
  type AppFailure,
  connectionFailure,
  serverFailure,
  timeoutFailure,
  unauthorizedFailure,
} from "./app-failure";

/**
 * Fetch wrapper mirroring mobile's `RequestMixin` + the Dio interceptor
 * stack in `dependency_injection/modules.dart` (ADR-0040's shared
 * vocabulary): attaches the bearer token, retries once after a
 * transparent refresh on 401, and turns the backend's inconsistent
 * plain-text-vs-JSON error bodies into an `AppFailure` — never a raw
 * fetch `Error` reaches a caller.
 */

// Includes the /v1 prefix (api/cmd/api/main.go mounts every module route
// under it) — every call site below passes a bare path like "/organizations",
// so the prefix has to live here, once, not repeated at each call site.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8080/v1";
const REQUEST_TIMEOUT_MS = 30_000;

// `POST /auth/login` and `POST /auth/refresh` are unauthenticated by
// design (ADR-0029) — never attach a bearer token or retry-after-refresh
// for these.
const UNAUTHENTICATED_PATHS = ["/auth/login", "/auth/refresh"];

export interface ApiFetchOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
}

export function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  return sendRequest<T>(path, options, false);
}

async function sendRequest<T>(
  path: string,
  options: ApiFetchOptions,
  isRetryAfterRefresh: boolean,
): Promise<T> {
  const isUnauthenticatedRoute = UNAUTHENTICATED_PATHS.includes(path);

  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    Accept: "application/json; charset=utf-8",
  };
  if (!isUnauthenticatedRoute) {
    const token = getAccessToken();
    if (token !== null) headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw timeoutFailure();
    }
    throw connectionFailure();
  } finally {
    clearTimeout(timeoutId);
  }

  if (response.status === 401 && !isRetryAfterRefresh && !isUnauthenticatedRoute) {
    const refreshed = await refreshAccessToken();
    if (refreshed) return sendRequest<T>(path, options, true);

    // The refresh token itself was rejected — the session is really over
    // (mirrors TokenRefreshInterceptor's behavior on a failed refresh).
    clearSession();
    throw unauthorizedFailure("Session expired");
  }

  if (!response.ok) {
    const message = await parseErrorBody(response);
    if (response.status === 401) throw unauthorizedFailure(message);
    throw serverFailure(message);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

async function parseErrorBody(response: Response): Promise<string> {
  // The Go backend writes plain-text bodies for most errors (net/http's
  // http.Error) and a JSON body only for a few handlers — same quirk
  // RequestMixin already had to handle on mobile.
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      const data = (await response.json()) as { message?: string };
      return data.message ?? "Error desconocido del servidor";
    } catch {
      return "Error desconocido del servidor";
    }
  }
  const text = await response.text();
  return text.length > 0 ? text : "Error desconocido del servidor";
}

// Dedupes concurrent refreshes the same way mobile's
// `_refreshing ??= _refresh()` does, so two 401s in flight at once don't
// rotate the refresh token twice.
let refreshing: Promise<boolean> | null = null;

function refreshAccessToken(): Promise<boolean> {
  refreshing ??= doRefresh().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function doRefresh(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (refreshToken === null) return false;

  try {
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!response.ok) return false;

    const data = (await response.json()) as {
      access_token: string;
      refresh_token: string;
    };
    setAuthenticated({ accessToken: data.access_token, refreshToken: data.refresh_token });
    return true;
  } catch {
    return false;
  }
}

export type { AppFailure };
