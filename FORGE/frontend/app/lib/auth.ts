export const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
export const AUTH_API = "/api/auth";

export class AuthRequestError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "AuthRequestError";
  }
}

export type AuthUser = {
  username: string;
  email: string;
  is_hod: boolean;
  is_staff: boolean;
  is_superuser: boolean;
};

type RequestOptions = {
  method?: string;
  body?: unknown;
};

export async function authRequest<T>(
  path: string,
  { method = "GET", body }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (typeof window !== "undefined") window.localStorage.removeItem("forge_token");

  let response: Response;
  try {
    response = await fetch(`${AUTH_API}/${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
    });
  } catch {
    throw new Error("Cannot reach the server. Make sure the backend is available.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = data?.detail ?? data;
    const message = Array.isArray(detail)
      ? detail.join("\n")
      : typeof detail === "object" && detail !== null
        ? Object.values(detail).flat().join("\n")
        : String(detail ?? `Request failed (${response.status}).`);
    throw new AuthRequestError(message, response.status);
  }
  return data as T;
}

export function getPostLoginPath(user: AuthUser) {
  return user.is_hod || user.is_staff || user.is_superuser ? "/approvals" : "/home";
}
