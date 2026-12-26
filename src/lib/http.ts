import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AppError } from "./security";
import { getDefaultDemoUser, verifyToken, type PublicUser } from "./services/auth.service";

export const SESSION_COOKIE_NAME = "twiggy_session";

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.get("authorization") || req.headers.get("Authorization");
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

/**
 * Strictly requires either a valid Bearer token or valid HttpOnly session cookie.
 * Used by eval endpoints, place_order, redemptions, and protected mutations.
 */
export async function getAuthenticatedUser(req: Request): Promise<PublicUser | null> {
  const bearer = extractBearerToken(req);
  if (bearer) {
    return verifyToken(bearer);
  }
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (sessionToken) {
    return verifyToken(sessionToken);
  }
  return null;
}

export async function requireUser(req: Request): Promise<PublicUser> {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    throw new AppError(
      "Authentication required. Provide a Bearer token or sign in.",
      401,
      "UNAUTHORIZED"
    );
  }
  return user;
}

/**
 * For browser UX convenience on read/browse routes: falls back to the demo user ONLY
 * when no Authorization header is sent (never masks an invalid Bearer token!).
 */
export async function getViewerUser(req: Request): Promise<PublicUser> {
  const bearer = extractBearerToken(req);
  if (bearer) {
    const user = verifyToken(bearer);
    if (!user) {
      throw new AppError("Invalid or expired Bearer token.", 401, "INVALID_TOKEN");
    }
    return user;
  }
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (sessionToken) {
    const user = verifyToken(sessionToken);
    if (user) return user;
  }
  return getDefaultDemoUser();
}

export function jsonError(err: unknown) {
  if (err instanceof AppError) {
    return NextResponse.json(
      {
        error: err.message,
        code: err.code,
        details: err.details ?? undefined,
      },
      { status: err.status }
    );
  }
  const message = err instanceof Error ? err.message : "Unexpected server error";
  console.error("[Twiggy API Error]", err);
  return NextResponse.json(
    { error: message, code: "INTERNAL_ERROR" },
    { status: 500 }
  );
}

export function setSessionCookie(res: NextResponse, token: string, expiresAt: string) {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAt),
  });
}
