export const BACKEND_URL = (
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://forge-2-0-backend.onrender.com"
).replace(/\/+$/, "");

const DEFAULT_TIMEOUT_MS = 65_000;

export class ApiError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

export function extractErrorMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    if (typeof record.detail === "string") return record.detail;
    if (typeof record.message === "string") return record.message;
    for (const [key, value] of Object.entries(record)) {
      if (Array.isArray(value) && typeof value[0] === "string") {
        return `${key}: ${value[0]}`;
      }
      if (typeof value === "string") {
        return `${key}: ${value}`;
      }
    }
  }
  if (status === 401) return "Your session has expired or you are not authorized. Please sign in again.";
  if (status >= 500) return "Server error occurred. Please try again in a moment.";
  return `Request failed (${status})`;
}

export interface ApiRequestOptions extends RequestInit {
  timeoutMs?: number;
  retries?: number;
  useProxy?: boolean;
  onWakingUp?: () => void;
}

function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("access_token") || window.localStorage.getItem("token");
}

export async function apiRequest<T = unknown>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    retries = 1,
    useProxy = false,
    onWakingUp,
    headers: customHeaders,
    ...fetchOptions
  } = options;

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = useProxy ? normalizedPath : `${BACKEND_URL}${normalizedPath}`;

  const headers = new Headers(customHeaders);
  if (!headers.has("Content-Type") && !(fetchOptions.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  const token = getStoredToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    if (attempt > 0 && onWakingUp) {
      onWakingUp();
    }

    try {
      const response = await fetch(url, {
        ...fetchOptions,
        headers,
        signal: controller.signal,
      });

      clearTimeout(timer);

      const contentType = response.headers.get("content-type") || "";
      const payload = contentType.includes("application/json")
        ? await response.json().catch(() => null)
        : await response.text().catch(() => null);

      if (!response.ok) {
        if (response.status === 401 && typeof window !== "undefined") {
          window.localStorage.removeItem("access_token");
          window.localStorage.removeItem("refresh_token");
          window.localStorage.removeItem("token");
          if (window.location.pathname !== "/") {
            window.location.href = "/";
          }
        }
        throw new ApiError(extractErrorMessage(payload, response.status), response.status, payload);
      }

      return payload as T;
    } catch (error) {
      clearTimeout(timer);
      lastError = error;

      const isTimeoutOrNetwork =
        error instanceof DOMException && error.name === "AbortError"
          ? true
          : error instanceof TypeError;

      if (isTimeoutOrNetwork && attempt < retries) {
        if (onWakingUp) onWakingUp();
        continue;
      }

      if (error instanceof ApiError) {
        throw error;
      }
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new ApiError(
          "The server took too long to respond (it may be waking up). Please try again.",
          408
        );
      }
      throw new ApiError(
        "Unable to reach the server. Please check your connection and try again.",
        0
      );
    }
  }

  throw lastError;
}
