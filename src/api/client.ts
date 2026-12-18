import type { ApiErrorBody } from "@/src/api/types";

type RequestBody = Record<string, unknown> | unknown[] | string | number | boolean | null | FormData;

export class YDeckApiError extends Error {
  code: string;
  status: number;
  details?: unknown;
  requestId?: string | null;
  retryAfter?: number | null;
  retryable?: boolean;

  constructor(args: {
    code: string;
    message: string;
    status: number;
    details?: unknown;
    requestId?: string | null;
    retryAfter?: number | null;
    retryable?: boolean;
  }) {
    super(args.message);
    this.name = "YDeckApiError";
    this.code = args.code;
    this.status = args.status;
    this.details = args.details;
    this.requestId = args.requestId;
    this.retryAfter = args.retryAfter;
    this.retryable = args.retryable;
  }
}

let accessToken: string | null = null;
let refreshPromise: Promise<string> | null = null;
let unauthorizedHandler: (() => void) | null = null;
let accessTokenRefreshedHandler: (() => void) | null = null;
const defaultApiBaseUrl = "https://api.ydeck.app";

export function setApiAccessToken(token: string | null) {
  accessToken = token;
}

export function getApiAccessToken() {
  return accessToken;
}

export function clearApiAccessToken() {
  accessToken = null;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export function setAccessTokenRefreshedHandler(handler: (() => void) | null) {
  accessTokenRefreshedHandler = handler;
}

export function getApiBaseUrl() {
  return process.env.NEXT_PUBLIC_YDECK_API_BASE_URL?.replace(/\/$/, "") ?? defaultApiBaseUrl;
}

function buildUrl(path: string) {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return normalizedPath;
}

function readCookie(name: string) {
  if (typeof document === "undefined") {
    return null;
  }
  return (
    document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(`${name}=`))
      ?.split("=")[1] ?? null
  );
}

export function hasWebRefreshSessionHint() {
  return Boolean(readCookie("ydeck_csrf"));
}

function parseRetryAfter(value: string | null) {
  if (!value) {
    return null;
  }
  const seconds = Number(value);
  return Number.isFinite(seconds) ? seconds : null;
}

async function parseResponseBody(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return null;
  }
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (!value || typeof value !== "object") {
    return false;
  }
  const maybe = value as { error?: unknown };
  if (!maybe.error || typeof maybe.error !== "object") {
    return false;
  }
  const error = maybe.error as { code?: unknown; message?: unknown };
  const metadata = maybe.error as { requestId?: unknown; retryable?: unknown };
  return (
    typeof error.code === "string" &&
    typeof error.message === "string" &&
    (metadata.requestId === undefined || typeof metadata.requestId === "string") &&
    (metadata.retryable === undefined || typeof metadata.retryable === "boolean")
  );
}

export function normalizeApiError(response: Response, body: unknown) {
  const requestId =
    response.headers.get("x-request-id") ??
    response.headers.get("x-ydeck-request-id") ??
    null;
  const retryAfter = parseRetryAfter(response.headers.get("retry-after"));

  if (isApiErrorBody(body)) {
    return new YDeckApiError({
      code: body.error.code,
      message: body.error.message || "Something went wrong. Please try again.",
      details: body.error.details,
      status: response.status,
      requestId: body.error.requestId ?? requestId,
      retryAfter,
      retryable: body.error.retryable,
    });
  }

  return new YDeckApiError({
    code: response.status === 401 ? "AUTH_REQUIRED" : `HTTP_${response.status}`,
    message: response.status >= 500 ? "Something went wrong. Please try again." : "The request failed.",
    status: response.status,
    requestId,
    retryAfter,
  });
}

/**
 * Only the codes Cloud uses for a missing, expired or revoked access token.
 * Other 401s are about the request itself — `CURRENT_PASSWORD_INVALID` on a
 * mistyped password — and refreshing for those resent the request and could
 * sign the user out over a typo. A 401 with no error body normalises to
 * AUTH_REQUIRED, so it still refreshes.
 */
const ACCESS_TOKEN_ERROR_CODES = new Set(["AUTH_REQUIRED", "AUTH_SESSION_EXPIRED", "AUTH_SESSION_REVOKED"]);

function shouldAttemptRefresh(error: YDeckApiError) {
  return ACCESS_TOKEN_ERROR_CODES.has(error.code);
}

async function fetchJson<T>(
  path: string,
  init: RequestInit & { body?: BodyInit | null },
): Promise<T> {
  const response = await fetch(buildUrl(path), init);
  const body = await parseResponseBody(response);

  if (!response.ok) {
    throw normalizeApiError(response, body);
  }

  return body as T;
}

const REFRESH_LOCK_NAME = "ydeck-auth-refresh";

/**
 * Cloud rotates the refresh cookie on every refresh and treats a reused,
 * already-rotated cookie as theft: it ends the whole session. All tabs share
 * one cookie, so two tabs refreshing at once would sign the user out. A
 * browser-wide lock makes tabs take turns; the second tab then sends the
 * cookie the first one just received. Browsers without Web Locks fall back to
 * the old per-tab behaviour.
 */
function withCrossTabRefreshLock<T>(run: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== "undefined"
    ? (navigator as Navigator & { locks?: LockManager }).locks
    : undefined;
  if (!locks?.request) return run();
  return locks.request(REFRESH_LOCK_NAME, { mode: "exclusive" }, () => run()) as Promise<T>;
}

export async function refreshWebAccessToken(
  options: { throwOnFailure?: boolean; notify?: boolean } = {},
): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = withCrossTabRefreshLock(async () => {
      // Read inside the lock: another tab may have just rotated the cookies.
      const csrf = readCookie("ydeck_csrf");
      const result = await fetchJson<{ accessToken: string }>("/api/v1/auth/refresh", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(csrf ? { "X-CSRF-Token": decodeURIComponent(csrf) } : {}),
        },
        body: JSON.stringify({}),
      });
      setApiAccessToken(result.accessToken);
      if (options.notify !== false) {
        accessTokenRefreshedHandler?.();
      }
      return result.accessToken;
    });
  }

  try {
    return await refreshPromise;
  } catch (error) {
    // Any refusal of the refresh itself (expired, revoked, reuse detected) means the session is gone.
    if (error instanceof YDeckApiError && (error.status === 401 || shouldAttemptRefresh(error))) {
      clearApiAccessToken();
    }
    if (options.throwOnFailure) {
      throw error;
    }
    return null;
  } finally {
    refreshPromise = null;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: RequestBody;
    signal?: AbortSignal;
    auth?: boolean;
    retryOnAuth?: boolean;
    headers?: HeadersInit;
  } = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const token = getApiAccessToken();
  const includedAccessToken = options.auth !== false && Boolean(token);
  const csrf = readCookie("ydeck_csrf");
  // A file upload goes as multipart: the browser writes the Content-Type itself,
  // boundary included, so setting one here would make the body unreadable.
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const hasJsonBody = options.body !== undefined && !isFormData;
  const headers = new Headers(options.headers);

  if (hasJsonBody && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (includedAccessToken && token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (csrf && (method !== "GET" || path.includes("/auth/refresh"))) {
    headers.set("X-CSRF-Token", decodeURIComponent(csrf));
  }

  const init: RequestInit & { body?: BodyInit | null } = {
    method,
    credentials: "include",
    headers,
    signal: options.signal,
    body: isFormData ? (options.body as FormData) : hasJsonBody ? JSON.stringify(options.body) : undefined,
  };

  try {
    return await fetchJson<T>(path, init);
  } catch (error) {
    if (
      error instanceof YDeckApiError &&
      options.auth !== false &&
      options.retryOnAuth !== false &&
      includedAccessToken &&
      shouldAttemptRefresh(error)
    ) {
      const nextToken = await refreshWebAccessToken();
      if (nextToken) {
        headers.set("Authorization", `Bearer ${nextToken}`);
        return fetchJson<T>(path, { ...init, headers });
      }
      unauthorizedHandler?.();
    }
    throw error;
  }
}

/**
 * Sends a request whose answer is read as it arrives (a stream of lines, for example), with the same bearer token,
 * CSRF header and refresh-once retry as apiRequest. Returns the response once it starts; a refused request throws
 * the same YDeckApiError apiRequest would.
 */
export async function apiStream(
  path: string,
  options: { method?: string; body?: FormData | Blob; accept: string; signal?: AbortSignal },
): Promise<Response> {
  const method = options.method ?? "POST";
  const send = (token: string | null) => {
    const headers = new Headers({ Accept: options.accept });
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const csrf = readCookie("ydeck_csrf");
    if (csrf && method !== "GET") headers.set("X-CSRF-Token", decodeURIComponent(csrf));
    return fetch(buildUrl(path), { method, credentials: "include", headers, body: options.body, signal: options.signal });
  };
  const token = getApiAccessToken();
  let response = await send(token);
  if (response.status === 401 && token) {
    const nextToken = await refreshWebAccessToken();
    if (nextToken) {
      response = await send(nextToken);
    } else {
      unauthorizedHandler?.();
    }
  }
  if (!response.ok) {
    throw normalizeApiError(response, await parseResponseBody(response));
  }
  return response;
}

/**
 * Fetch a file (e.g. a CSV export) as raw bytes. Uses the same bearer token and
 * refresh-once retry as apiRequest — a plain `<a href>` sends no token, and the
 * API does not accept cookies for these routes.
 */
export async function apiDownload(
  path: string,
  options: { signal?: AbortSignal } = {},
): Promise<{ blob: Blob; filename: string | null }> {
  const send = (token: string | null) => {
    const headers = new Headers();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return fetch(buildUrl(path), { method: "GET", credentials: "include", headers, signal: options.signal });
  };
  const token = getApiAccessToken();
  let response = await send(token);
  if (response.status === 401 && token) {
    const nextToken = await refreshWebAccessToken();
    if (nextToken) {
      response = await send(nextToken);
    } else {
      unauthorizedHandler?.();
    }
  }
  if (!response.ok) {
    throw normalizeApiError(response, await parseResponseBody(response));
  }
  const disposition = response.headers.get("content-disposition") ?? "";
  const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1] ?? null;
  // blob() keeps the bytes as sent, including the BOM Excel needs for Cyrillic.
  return { blob: await response.blob(), filename };
}

/** Hand a downloaded file to the browser's save flow. */
export function saveDownloadedFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function getHumanErrorMessage(error: unknown) {
  if (error instanceof YDeckApiError) {
    const support = error.requestId ? ` Request ID: ${error.requestId}.` : "";
    switch (error.code) {
      case "AUTH_INVALID_CREDENTIALS":
        return "The email or password is not correct.";
      case "DESKTOP_AUTHENTICATION_REQUIRED":
        return process.env.NODE_ENV !== "production"
          ? `The local web app reached the YDeck Desktop daemon instead of the main API. Set YDECK_API_PROXY_TARGET=http://localhost:2026, then restart the frontend.${support}`
          : `Unable to sign in right now. Please try again later.${support}`;
      case "AUTH_EMAIL_NOT_VERIFIED":
        return "Please verify your email before continuing.";
      case "AUTH_REGISTRATION_UNAVAILABLE":
        return "You may already have a YDeck account with this email. Try signing in, sending a verification code, or resetting your password.";
      case "AUTH_MAIL_DELIVERY_UNAVAILABLE":
      case "AUTH_EMAIL_PROVIDER_UNAVAILABLE":
      case "AUTH_EMAIL_PROVIDER_RATE_LIMITED":
      case "AUTH_EMAIL_CONFIGURATION_ERROR":
      case "AUTH_EMAIL_DELIVERY_FAILED":
        return process.env.NODE_ENV !== "production"
          ? `Authentication email delivery is unavailable. In local development, set AUTH_MAIL_PROVIDER=console, AUTH_STATIC_VERIFICATION_CODE_ENABLED=true, and AUTH_STATIC_VERIFICATION_CODE to a development code in the backend .env, then restart the backend.${support}`
          : `Authentication email delivery is temporarily unavailable. Please try again later.${support}`;
      case "AUTH_CSRF_INVALID":
        return process.env.NODE_ENV !== "production"
          ? `The local browser session could not be restored. Add http://localhost:3005 to AUTH_ALLOWED_WEB_ORIGINS in the backend .env, then restart the backend.${support}`
          : `Your session could not be restored. Please sign in again.${support}`;
      case "AUTH_RATE_LIMITED":
      case "ACCOUNT_RATE_LIMITED":
      case "RATE_LIMITED":
        return "Too many attempts. Wait a moment, then try again.";
      case "AUTH_CODE_INVALID":
        return "That code is not valid. Check the email and try again.";
      case "AUTH_CODE_EXPIRED":
        return "That code has expired. Request a new code to continue.";
      case "AUTH_CODE_ATTEMPTS_EXCEEDED":
        return "Too many code attempts. Request a new code when allowed.";
      case "RECENT_AUTH_REQUIRED":
        return "Please sign in again before making this security change.";
      case "CURRENT_PASSWORD_INVALID":
        return "The current password is not correct.";
      case "PROFILE_VALIDATION_FAILED":
        return "Check the profile fields and try again.";
      case "INVALID_TIME_ZONE":
        return "Choose a valid time zone and try again.";
      case "SOLE_WORKSPACE_OWNER":
        return "Transfer ownership of your organization workspace before deleting this account.";
      case "ACTIVE_SUBSCRIPTION_BLOCKS_DELETION":
        return "Cancel the active workspace subscription before deleting this account.";
      case "ACCOUNT_DELETION_ALREADY_PENDING":
        return "Account deletion is already scheduled.";
      case "ACCOUNT_DELETION_NOT_PENDING":
        return "There is no pending account deletion to cancel.";
      case "BILLING_PERMISSION_DENIED":
        return "You can view billing, but only workspace owners or admins can change it.";
      case "PAIRING_EXPIRED":
        return "This pairing code expired. Start pairing again from YDeck Desktop.";
      case "PAIRING_ALREADY_USED":
        return "This pairing request has already been used or decided.";
      case "PAIRING_NOT_FOUND":
        return "We could not find that pairing request. Check the code and try again.";
      case "PAIRING_DENIED":
        return "This pairing request was denied. Start again from YDeck Desktop if you want to connect.";
      case "PAIRING_RATE_LIMITED":
        return "Too many pairing attempts. Wait before trying again.";
      case "BILLING_PROVIDER_ERROR":
      case "CHECKOUT_CREATION_FAILED":
      case "SUBSCRIPTION_CHANGE_NOT_ALLOWED":
      case "SUBSCRIPTION_REACTIVATION_NOT_ALLOWED":
      case "SUBSCRIPTION_STATE_CONFLICT":
        return `Unable to update billing right now. Please try again.${support}`;
      case "HTTP_429":
        return "Too many attempts. Wait a moment, then try again.";
      case "ACCOUNT_DELETION_PENDING":
        return "Your account is scheduled for deletion. Cancel the deletion in Account settings to keep using YDeck.";
      case "ACCOUNT_SUSPENDED":
      case "AUTH_ACCOUNT_SUSPENDED":
        return `This account is suspended. Contact YDeck support for help.${support}`;
      case "PASSWORD_ALREADY_CONFIGURED":
        return "This account already has a password. Use Change password instead.";
      case "BAD_REQUEST":
      case "VALIDATION_FAILED":
        return "Some of the details weren't accepted. Check what you entered and try again.";
      case "BILLING_DISABLED":
      case "BILLING_NOT_CONFIGURED":
        return `Billing isn't available right now. Please try again later.${support}`;
      case "CHECKOUT_ALREADY_IN_PROGRESS":
        return "A checkout is already open for this workspace. Finish it in the other tab, or wait a few minutes and try again.";
      case "ACTIVE_SUBSCRIPTION_EXISTS":
        return "This workspace already has an active subscription. Change the plan from Billing instead.";
      case "PLAN_NOT_FOUND":
      case "PLAN_NOT_PURCHASABLE":
        return "That plan isn't available. Choose another plan.";
      case "BILLING_CUSTOMER_NOT_FOUND":
      case "SUBSCRIPTION_NOT_FOUND":
        return "This workspace doesn't have a subscription to manage yet.";
      case "INVALID_RETURN_URL":
        return `Unable to open billing right now. Please try again.${support}`;
      case "AUTHENTICATION_REQUIRED":
        return "Sign in to the YDeck web console to approve this device.";
      case "API_VERSION_UNSUPPORTED":
        return "This version of YDeck Desktop is no longer supported. Update YDeck Desktop, then try again.";
      case "DESKTOP_API_DISABLED":
        return `YDeck Desktop connections are temporarily unavailable. Please try again later.${support}`;
      case "FEATURE_FLAG_DISABLED":
        return "This feature isn't available for your workspace yet.";
      case "ENTITLEMENT_REQUIRED":
        return "Your plan doesn't include this feature. Upgrade in Billing to use it.";
      case "WORKSPACE_PERMISSION_REQUIRED":
        return "You don't have permission to do this in this workspace. Ask a workspace owner or admin.";
      case "INTERNAL":
      case "INTERNAL_ERROR":
      case "HTTP_500":
      case "HTTP_502":
      case "HTTP_503":
      case "HTTP_504":
        return `Something went wrong. Please try again.${support}`;
      default: {
        const specific = specificServerMessage(error);
        if (specific) return `${specific}${support}`;
        if (error.code === "FORBIDDEN" || error.status === 403) {
          return "You don't have permission to do this in this workspace. Ask a workspace owner or admin.";
        }
        if (error.code === "NOT_FOUND" || error.status === 404) {
          return "We couldn't find that. It may have been removed. Refresh and try again.";
        }
        if (error.code === "CONFLICT" || error.status === 409) {
          return "This changed since you loaded it. Refresh and try again.";
        }
        return `Something went wrong. Please try again.${support}`;
      }
    }
  }
  return "Something went wrong. Please try again.";
}

/** Default messages that say nothing beyond the status code. */
const GENERIC_SERVER_MESSAGES = new Set([
  "bad request",
  "unauthorized",
  "forbidden",
  "not found",
  "route not found",
  "conflict",
  "too many requests",
  "internal server error",
  "validation failed",
  "authentication failed",
  "the request failed.",
  "something went wrong. please try again.",
]);

/**
 * Cloud's 4xx messages are written for people ("User is already a member",
 * "The new password must differ from the current password"). When the console
 * has no copy of its own for a code, showing that beats a generic failure.
 * 5xx messages are never shown: they can describe internals.
 */
function specificServerMessage(error: YDeckApiError): string | null {
  if (error.status < 400 || error.status >= 500) return null;
  const message = error.message?.trim();
  if (!message || message.length > 300) return null;
  if (GENERIC_SERVER_MESSAGES.has(message.toLowerCase())) return null;
  return /[.!?]$/.test(message) ? message : `${message}.`;
}
