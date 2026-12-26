import { getDb } from "@/db";
import {
  AppError,
  generateId,
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from "@/lib/security";
import { getCityCoords } from "@/lib/geo";
import { DEFAULT_USER_EMAIL, type Allergen, type Diet } from "@/lib/constants";

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  city: string;
  address: string;
  lat: number;
  lng: number;
  diet: Diet;
  allergens: Allergen[];
  budget: number | null;
  spice_pref: number;
  created_at: string;
}

interface DbUserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  role: "user" | "admin";
  city: string;
  address: string;
  lat: number;
  lng: number;
  diet: Diet;
  allergens_json: string;
  budget: number | null;
  spice_pref: number;
  created_at: string;
}

export function mapUser(row: DbUserRow): PublicUser {
  let allergens: Allergen[] = [];
  try {
    allergens = JSON.parse(row.allergens_json || "[]");
  } catch {
    allergens = [];
  }
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    city: row.city,
    address: row.address,
    lat: row.lat,
    lng: row.lng,
    diet: row.diet,
    allergens,
    budget: row.budget,
    spice_pref: row.spice_pref,
    created_at: row.created_at,
  };
}

export function getUserById(userId: string): PublicUser | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(userId) as DbUserRow | undefined;
  return row ? mapUser(row) : null;
}

export function getDefaultDemoUser(): PublicUser {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(DEFAULT_USER_EMAIL) as DbUserRow | undefined;
  if (!row) {
    throw new AppError("Demo user not initialized", 500, "SEED_MISSING");
  }
  return mapUser(row);
}

export function issueToken(
  userId: string,
  kind: "session" | "bearer" = "bearer",
  label = "api-token",
  ttlHours = 24 * 7
): { token: string; expiresAt: string } {
  const db = getDb();
  const token = generateOpaqueToken(kind === "session" ? "twgs" : "twgb");
  const tokenHash = sha256Hex(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlHours * 3600 * 1000).toISOString();

  db.prepare(`
    INSERT INTO auth_tokens (token_hash, user_id, kind, label, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(tokenHash, userId, kind, label, expiresAt, now.toISOString());

  return { token, expiresAt };
}

export function revokeToken(rawToken: string): void {
  const db = getDb();
  db.prepare("DELETE FROM auth_tokens WHERE token_hash = ?").run(sha256Hex(rawToken));
}

export function verifyToken(rawToken: string | null | undefined): PublicUser | null {
  if (!rawToken) return null;
  const db = getDb();
  const hash = sha256Hex(rawToken);
  const row = db
    .prepare(`
      SELECT u.*, t.expires_at as token_expires_at
      FROM auth_tokens t
      JOIN users u ON u.id = t.user_id
      WHERE t.token_hash = ?
    `)
    .get(hash) as (DbUserRow & { token_expires_at: string }) | undefined;

  if (!row) return null;
  if (Date.parse(row.token_expires_at) <= Date.now()) {
    db.prepare("DELETE FROM auth_tokens WHERE token_hash = ?").run(hash);
    return null;
  }
  return mapUser(row);
}

export function registerUser(input: {
  email: string;
  password: string;
  name: string;
  city?: string;
  address?: string;
  diet?: Diet;
  allergens?: Allergen[];
  budget?: number | null;
  spice_pref?: number;
}): PublicUser {
  const db = getDb();
  const email = input.email.trim().toLowerCase();
  const existing = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(email);
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_EXISTS");
  }

  const city = input.city || "Bengaluru";
  const coords = getCityCoords(city);
  const now = new Date().toISOString();
  const id = generateId("usr");

  db.prepare(`
    INSERT INTO users
      (id, email, name, password_hash, role, city, address, lat, lng, diet, allergens_json, budget, spice_pref, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'user', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    email,
    input.name.trim(),
    hashPassword(input.password),
    city,
    input.address?.trim() || `City Centre, ${city}`,
    coords.lat,
    coords.lng,
    input.diet || "veg",
    JSON.stringify(input.allergens ?? []),
    input.budget ?? null,
    input.spice_pref ?? 3,
    now,
    now
  );

  // Welcome coins for new account
  db.prepare(`
    INSERT OR IGNORE INTO coin_ledger (id, user_id, delta, tx_type, description, ref_key, created_at)
    VALUES (?, ?, 100, 'WELCOME_BONUS', 'Welcome bonus Twiggy Coins', ?, ?)
  `).run(generateId("led"), id, `welcome:${id}`, now);

  return getUserById(id)!;
}

export function loginUser(email: string, password: string): PublicUser {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(email.trim().toLowerCase()) as DbUserRow | undefined;
  if (!row || !verifyPassword(password, row.password_hash)) {
    throw new AppError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
  }
  return mapUser(row);
}

/**
 * Used by POST /api/eval/token to issue a fresh isolated user + bearer token
 * matching the exact profile requested by competition evaluators.
 */
export function issueEvalToken(profile: {
  email?: string;
  name?: string;
  city?: string;
  address?: string;
  lat?: number;
  lng?: number;
  diet?: Diet;
  allergens?: Allergen[];
  budget?: number | null;
  spice_pref?: number;
}): { token: string; token_type: "Bearer"; expires_at: string; user: PublicUser } {
  const db = getDb();
  const now = new Date().toISOString();
  const city = profile.city || "Bengaluru";
  const coords = getCityCoords(city);
  const email = (
    profile.email ||
    `eval_${generateId("u")}@eval.twiggygenie.local`
  )
    .trim()
    .toLowerCase();

  let row = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(email) as DbUserRow | undefined;

  if (!row) {
    const id = generateId("usr");
    db.prepare(`
      INSERT INTO users
        (id, email, name, password_hash, role, city, address, lat, lng, diet, allergens_json, budget, spice_pref, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'user', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      email,
      profile.name || "Eval Tester",
      hashPassword(generateOpaqueToken("pw")),
      city,
      profile.address || `Central ${city}`,
      profile.lat ?? coords.lat,
      profile.lng ?? coords.lng,
      profile.diet || "veg",
      JSON.stringify(profile.allergens ?? []),
      profile.budget ?? null,
      profile.spice_pref ?? 3,
      now,
      now
    );
    row = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as unknown as DbUserRow;
  } else {
    db.prepare(`
      UPDATE users
      SET name = COALESCE(?, name),
          city = ?,
          address = COALESCE(?, address),
          lat = ?,
          lng = ?,
          diet = ?,
          allergens_json = ?,
          budget = ?,
          spice_pref = ?,
          updated_at = ?
      WHERE id = ?
    `).run(
      profile.name ?? null,
      city,
      profile.address ?? null,
      profile.lat ?? coords.lat,
      profile.lng ?? coords.lng,
      profile.diet ?? row.diet,
      JSON.stringify(profile.allergens ?? JSON.parse(row.allergens_json || "[]")),
      profile.budget !== undefined ? profile.budget : row.budget,
      profile.spice_pref ?? row.spice_pref,
      now,
      row.id
    );
    row = db.prepare("SELECT * FROM users WHERE id = ?").get(row.id) as unknown as DbUserRow;
  }

  const { token, expiresAt } = issueToken(row.id, "bearer", "eval-token", 24);
  return {
    token,
    token_type: "Bearer",
    expires_at: expiresAt,
    user: mapUser(row),
  };
}

export function updateUserProfile(
  userId: string,
  patch: {
    name?: string;
    city?: string;
    address?: string;
    diet?: Diet;
    allergens?: Allergen[];
    budget?: number | null;
    spice_pref?: number;
  }
): PublicUser {
  const db = getDb();
  const current = getUserById(userId);
  if (!current) throw new AppError("User not found", 404, "USER_NOT_FOUND");

  const nextCity = patch.city ?? current.city;
  const coords = nextCity !== current.city ? getCityCoords(nextCity) : { lat: current.lat, lng: current.lng };
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE users
    SET name = ?,
        city = ?,
        address = ?,
        lat = ?,
        lng = ?,
        diet = ?,
        allergens_json = ?,
        budget = ?,
        spice_pref = ?,
        updated_at = ?
    WHERE id = ?
  `).run(
    patch.name?.trim() || current.name,
    nextCity,
    patch.address?.trim() || current.address,
    coords.lat,
    coords.lng,
    patch.diet ?? current.diet,
    JSON.stringify(patch.allergens ?? current.allergens),
    patch.budget === undefined ? current.budget : patch.budget,
    patch.spice_pref ?? current.spice_pref,
    now,
    userId
  );

  return getUserById(userId)!;
}

export function listUsersForDemoSwitcher(): Array<Pick<PublicUser, "id" | "email" | "name" | "role" | "city" | "diet" | "allergens">> {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, email, name, role, city, diet, allergens_json FROM users WHERE email IN (?, ?) ORDER BY role ASC"
    )
    .all(
      DEFAULT_USER_EMAIL,
      process.env.TWIGGY_ADMIN_EMAIL || "admin@twiggygenie.local"
    ) as Array<{
    id: string;
    email: string;
    name: string;
    role: "user" | "admin";
    city: string;
    diet: Diet;
    allergens_json: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    name: r.name,
    role: r.role,
    city: r.city,
    diet: r.diet,
    allergens: JSON.parse(r.allergens_json || "[]"),
  }));
}
