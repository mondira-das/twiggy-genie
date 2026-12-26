import { NextResponse } from "next/server";
import { z } from "zod";
import { ALLERGENS, DIETS } from "@/lib/constants";
import {
  getViewerUser,
  jsonError,
  setSessionCookie,
  SESSION_COOKIE_NAME,
} from "@/lib/http";
import {
  issueToken,
  listUsersForDemoSwitcher,
  loginUser,
  registerUser,
  revokeToken,
  updateUserProfile,
} from "@/lib/services/auth.service";
import { cookies } from "next/headers";

export async function GET(req: Request) {
  try {
    const user = await getViewerUser(req);
    const demoUsers = listUsersForDemoSwitcher();
    return NextResponse.json({ user, demo_users: demoUsers });
  } catch (err) {
    return jsonError(err);
  }
}

const patchSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  city: z.string().min(1).max(60).optional(),
  address: z.string().min(1).max(200).optional(),
  diet: z.enum(DIETS).optional(),
  allergens: z.array(z.enum(ALLERGENS)).optional(),
  budget: z.number().positive().nullable().optional(),
  spice_pref: z.number().int().min(0).max(5).optional(),
});

export async function PATCH(req: Request) {
  try {
    const user = await getViewerUser(req);
    const body = patchSchema.parse(await req.json());
    const updated = updateUserProfile(user.id, body);
    return NextResponse.json({ user: updated });
  } catch (err) {
    return jsonError(err);
  }
}

const authActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("login"),
    email: z.string().email(),
    password: z.string().min(1),
  }),
  z.object({
    action: z.literal("register"),
    email: z.string().email(),
    password: z.string().min(6),
    name: z.string().min(1).max(80),
    city: z.string().optional(),
    diet: z.enum(DIETS).optional(),
    allergens: z.array(z.enum(ALLERGENS)).optional(),
  }),
  z.object({
    action: z.literal("logout"),
  }),
  z.object({
    action: z.literal("mint_token"),
    label: z.string().max(60).optional(),
  }),
]);

export async function POST(req: Request) {
  try {
    const body = authActionSchema.parse(await req.json());
    if (body.action === "login") {
      const user = loginUser(body.email, body.password);
      const { token, expiresAt } = issueToken(user.id, "session", "browser-login");
      const res = NextResponse.json({ user });
      setSessionCookie(res, token, expiresAt);
      return res;
    }
    if (body.action === "register") {
      const user = registerUser(body);
      const { token, expiresAt } = issueToken(user.id, "session", "browser-register");
      const res = NextResponse.json({ user }, { status: 201 });
      setSessionCookie(res, token, expiresAt);
      return res;
    }
    if (body.action === "mint_token") {
      const user = await getViewerUser(req);
      const issued = issueToken(user.id, "bearer", body.label || "ui-token", 24);
      return NextResponse.json({ ...issued, token_type: "Bearer" });
    }
    // logout
    const cookieStore = await cookies();
    const tok = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (tok) revokeToken(tok);
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  } catch (err) {
    return jsonError(err);
  }
}
