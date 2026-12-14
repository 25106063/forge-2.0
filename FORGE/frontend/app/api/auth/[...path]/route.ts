import { NextRequest, NextResponse } from "next/server";

const TOKEN_COOKIE = "forge_token";
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

function isAllowedPath(path: string[]) {
  if (path.length === 1 && ["login", "register", "approvals", "logout", "me"].includes(path[0])) {
    return true;
  }
  return (
    path.length === 2 &&
    ["login-requests", "approvals"].includes(path[0]) &&
    /^[0-9a-f-]{36}$/i.test(path[1])
  );
}

function clearTokenCookie(response: NextResponse) {
  response.cookies.set(TOKEN_COOKIE, "", { ...COOKIE_OPTIONS, maxAge: 0 });
}

async function handleAuthRequest(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  if (!isAllowedPath(path)) {
    return NextResponse.json({ detail: "Authentication endpoint not found." }, { status: 404 });
  }

  const allowedMethod =
    request.method === "GET"
      ? ["approvals", "login-requests", "me"].includes(path[0])
      : request.method === "POST" &&
        (["login", "register", "logout"].includes(path[0]) ||
          (path.length === 2 && path[0] === "approvals"));
  if (!allowedMethod) {
    return NextResponse.json({ detail: "Method not allowed." }, { status: 405 });
  }

  const apiOrigin = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  if (!apiOrigin) {
    return NextResponse.json(
      { detail: "The authentication service is not configured." },
      { status: 503 },
    );
  }

  const headers = new Headers({ Accept: "application/json" });
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  const token = request.cookies.get(TOKEN_COOKIE)?.value;
  if (token) headers.set("Authorization", `Token ${token}`);

  let upstream: Response;
  try {
    upstream = await fetch(`${apiOrigin}/api/auth/${path.map(encodeURIComponent).join("/")}/`, {
      method: request.method,
      headers,
      body: request.method === "GET" ? undefined : await request.text(),
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    const response = NextResponse.json(
      { detail: "Cannot reach the authentication service." },
      { status: 502 },
    );
    if (path[0] === "logout") clearTokenCookie(response);
    return response;
  }

  const responseText = await upstream.text();
  const responseContentType = upstream.headers.get("content-type") ?? "text/plain";
  if (upstream.status === 204) {
    const response = new NextResponse(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
    if (path[0] === "logout") clearTokenCookie(response);
    return response;
  }

  if (!responseContentType.includes("application/json")) {
    const response = new NextResponse(responseText, {
      status: upstream.status,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": responseContentType,
      },
    });
    if (path[0] === "logout") clearTokenCookie(response);
    return response;
  }

  let payload: unknown;
  try {
    payload = JSON.parse(responseText);
  } catch {
    const response = new NextResponse(responseText, {
      status: upstream.status,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": responseContentType,
      },
    });
    if (path[0] === "logout") clearTokenCookie(response);
    return response;
  }

  let issuedToken: string | undefined;
  let safePayload = payload;
  if (payload !== null && typeof payload === "object" && !Array.isArray(payload)) {
    const { token: responseToken, ...publicPayload } = payload as Record<string, unknown>;
    if (typeof responseToken === "string") issuedToken = responseToken;
    safePayload = publicPayload;
  }

  const response = NextResponse.json(safePayload, {
    status: upstream.status,
    headers: { "Cache-Control": "no-store" },
  });
  if (upstream.ok && issuedToken) {
    response.cookies.set(TOKEN_COOKIE, issuedToken, COOKIE_OPTIONS);
  }
  if (path[0] === "logout") clearTokenCookie(response);
  return response;
}

export const GET = handleAuthRequest;
export const POST = handleAuthRequest;
