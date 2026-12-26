import { getDb, withTransaction } from "@/db";
import { AppError, generateCouponCode, generateId } from "@/lib/security";

export interface LedgerEntry {
  id: string;
  user_id: string;
  delta: number;
  tx_type: string;
  description: string;
  ref_key: string;
  created_at: string;
}

export interface RewardTier {
  id: string;
  name: string;
  description: string;
  coins_required: number;
  discount_rupees: number;
  min_order_rupees: number;
  expiry_days: number;
  active: boolean;
  updated_at: string;
}

export interface CouponDTO {
  code: string;
  user_id: string;
  source: "REWARD_REDEMPTION" | "PLAY_AND_WIN";
  title: string;
  discount_type: "FLAT" | "PERCENT";
  discount_value: number;
  max_discount: number | null;
  min_order: number;
  expires_at: string;
  used_at: string | null;
  used_order_id: string | null;
  created_at: string;
  is_expired: boolean;
  is_usable: boolean;
}

export function getCoinBalance(userId: string): {
  available: number;
  totalEarned: number;
  totalRedeemed: number;
} {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT
        COALESCE(SUM(delta), 0) as available,
        COALESCE(SUM(CASE WHEN delta > 0 THEN delta ELSE 0 END), 0) as earned,
        COALESCE(SUM(CASE WHEN delta < 0 THEN -delta ELSE 0 END), 0) as redeemed
      FROM coin_ledger
      WHERE user_id = ?
    `)
    .get(userId) as { available: number; earned: number; redeemed: number };

  return {
    available: Math.max(0, row.available),
    totalEarned: row.earned,
    totalRedeemed: row.redeemed,
  };
}

export function listLedger(userId: string, limit = 50): LedgerEntry[] {
  const db = getDb();
  return db
    .prepare(
      "SELECT * FROM coin_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT ?"
    )
    .all(userId, limit) as unknown as LedgerEntry[];
}

export function creditCoinsIdempotent(input: {
  userId: string;
  amount: number;
  txType: string;
  description: string;
  refKey: string;
}): boolean {
  if (input.amount <= 0) return false;
  const db = getDb();
  const result = db
    .prepare(`
      INSERT OR IGNORE INTO coin_ledger (id, user_id, delta, tx_type, description, ref_key, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      generateId("led"),
      input.userId,
      Math.round(input.amount),
      input.txType,
      input.description,
      input.refKey,
      new Date().toISOString()
    );
  return Number(result.changes) > 0;
}

export function listRewardTiers(includeInactive = false): RewardTier[] {
  const db = getDb();
  const rows = db
    .prepare(
      includeInactive
        ? "SELECT * FROM reward_tiers ORDER BY coins_required ASC, discount_rupees ASC"
        : "SELECT * FROM reward_tiers WHERE active = 1 ORDER BY coins_required ASC, discount_rupees ASC"
    )
    .all() as Array<Omit<RewardTier, "active"> & { active: number }>;

  return rows.map((r) => ({ ...r, active: Boolean(r.active) }));
}

export function upsertRewardTier(input: {
  id?: string;
  name: string;
  description: string;
  coins_required: number;
  discount_rupees: number;
  min_order_rupees: number;
  expiry_days: number;
  active: boolean;
}): RewardTier {
  const db = getDb();
  const id = input.id || generateId("tier");
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO reward_tiers
      (id, name, description, coins_required, discount_rupees, min_order_rupees, expiry_days, active, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      description = excluded.description,
      coins_required = excluded.coins_required,
      discount_rupees = excluded.discount_rupees,
      min_order_rupees = excluded.min_order_rupees,
      expiry_days = excluded.expiry_days,
      active = excluded.active,
      updated_at = excluded.updated_at
  `).run(
    id,
    input.name.trim(),
    input.description.trim(),
    Math.round(input.coins_required),
    Math.round(input.discount_rupees),
    Math.round(input.min_order_rupees),
    Math.max(1, Math.round(input.expiry_days)),
    input.active ? 1 : 0,
    now
  );

  const row = db.prepare("SELECT * FROM reward_tiers WHERE id = ?").get(id) as Omit<
    RewardTier,
    "active"
  > & { active: number };
  return { ...row, active: Boolean(row.active) };
}

export function listCoupons(userId: string): CouponDTO[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT * FROM coupons WHERE user_id = ? ORDER BY created_at DESC LIMIT 50"
    )
    .all(userId) as Array<Omit<CouponDTO, "is_expired" | "is_usable">>;
  const nowMs = Date.now();
  return rows.map((c) => {
    const expired = Date.parse(c.expires_at) <= nowMs;
    return {
      ...c,
      is_expired: expired,
      is_usable: !expired && !c.used_at,
    };
  });
}

export function listRedemptions(userId: string) {
  const db = getDb();
  return db
    .prepare(`
      SELECT r.*, t.name as tier_name, t.discount_rupees, c.expires_at, c.used_at
      FROM redemptions r
      JOIN reward_tiers t ON t.id = r.tier_id
      LEFT JOIN coupons c ON c.code = r.coupon_code
      WHERE r.user_id = ?
      ORDER BY r.created_at DESC
    `)
    .all(userId) as Array<{
    id: string;
    tier_id: string;
    tier_name: string;
    coins_spent: number;
    discount_rupees: number;
    coupon_code: string;
    expires_at: string;
    used_at: string | null;
    created_at: string;
  }>;
}

/**
 * Atomic coin redemption:
 * - Never trusts any frontend coin balance.
 * - Uses BEGIN IMMEDIATE + idempotency key to prevent race conditions and double redemptions.
 */
export function redeemRewardTier(
  userId: string,
  tierId: string,
  idempotencyKey: string
): {
  redemptionId: string;
  coupon: CouponDTO;
  balance: { available: number; totalEarned: number; totalRedeemed: number };
} {
  if (!idempotencyKey || idempotencyKey.trim().length < 6) {
    throw new AppError("A valid idempotencyKey is required for redemption.", 400, "INVALID_IDEMPOTENCY_KEY");
  }
  const db = getDb();

  return withTransaction(db, () => {
    const existing = db
      .prepare("SELECT * FROM redemptions WHERE idempotency_key = ?")
      .get(idempotencyKey.trim()) as
      | { id: string; user_id: string; coupon_code: string }
      | undefined;

    if (existing) {
      if (existing.user_id !== userId) {
        throw new AppError("Idempotency key belongs to another user.", 409, "IDEMPOTENCY_CONFLICT");
      }
      const existingCoupon = db
        .prepare("SELECT * FROM coupons WHERE code = ?")
        .get(existing.coupon_code) as Omit<CouponDTO, "is_expired" | "is_usable">;
      const expired = Date.parse(existingCoupon.expires_at) <= Date.now();
      return {
        redemptionId: existing.id,
        coupon: { ...existingCoupon, is_expired: expired, is_usable: !expired && !existingCoupon.used_at },
        balance: getCoinBalance(userId),
      };
    }

    const tier = db
      .prepare("SELECT * FROM reward_tiers WHERE id = ? AND active = 1")
      .get(tierId) as (Omit<RewardTier, "active"> & { active: number }) | undefined;

    if (!tier) {
      throw new AppError("Selected reward tier is not available.", 404, "TIER_NOT_FOUND");
    }

    const balanceRow = db
      .prepare("SELECT COALESCE(SUM(delta), 0) as available FROM coin_ledger WHERE user_id = ?")
      .get(userId) as { available: number };

    if (balanceRow.available < tier.coins_required) {
      throw new AppError(
        `You need ${tier.coins_required} Twiggy Coins for this reward (current balance: ${balanceRow.available}).`,
        409,
        "INSUFFICIENT_COINS",
        { required: tier.coins_required, available: balanceRow.available }
      );
    }

    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + tier.expiry_days * 24 * 60 * 60 * 1000
    ).toISOString();
    const redemptionId = generateId("rdm");
    const couponCode = generateCouponCode("TWG");

    db.prepare(`
      INSERT INTO coin_ledger (id, user_id, delta, tx_type, description, ref_key, created_at)
      VALUES (?, ?, ?, 'REDEMPTION', ?, ?, ?)
    `).run(
      generateId("led"),
      userId,
      -tier.coins_required,
      `Redeemed ${tier.name} (₹${tier.discount_rupees} off)`,
      `redemption:${redemptionId}`,
      now.toISOString()
    );

    db.prepare(`
      INSERT INTO coupons
        (code, user_id, source, title, discount_type, discount_value, max_discount, min_order, expires_at, created_at)
      VALUES (?, ?, 'REWARD_REDEMPTION', ?, 'FLAT', ?, ?, ?, ?, ?)
    `).run(
      couponCode,
      userId,
      `${tier.name} — ₹${tier.discount_rupees} off`,
      tier.discount_rupees,
      tier.discount_rupees,
      tier.min_order_rupees,
      expiresAt,
      now.toISOString()
    );

    db.prepare(`
      INSERT INTO redemptions (id, user_id, tier_id, coins_spent, coupon_code, idempotency_key, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      redemptionId,
      userId,
      tier.id,
      tier.coins_required,
      couponCode,
      idempotencyKey.trim(),
      now.toISOString()
    );

    const coupon: CouponDTO = {
      code: couponCode,
      user_id: userId,
      source: "REWARD_REDEMPTION",
      title: `${tier.name} — ₹${tier.discount_rupees} off`,
      discount_type: "FLAT",
      discount_value: tier.discount_rupees,
      max_discount: tier.discount_rupees,
      min_order: tier.min_order_rupees,
      expires_at: expiresAt,
      used_at: null,
      used_order_id: null,
      created_at: now.toISOString(),
      is_expired: false,
      is_usable: true,
    };

    return {
      redemptionId,
      coupon,
      balance: getCoinBalance(userId),
    };
  });
}

export function validateCouponForSubtotal(
  userId: string,
  couponCode: string,
  subtotal: number
): { coupon: CouponDTO; discountRupees: number } {
  const db = getDb();
  const normalized = couponCode.trim().toUpperCase();
  const row = db
    .prepare("SELECT * FROM coupons WHERE UPPER(code) = ?")
    .get(normalized) as Omit<CouponDTO, "is_expired" | "is_usable"> | undefined;

  if (!row) {
    throw new AppError(`Coupon '${couponCode}' not found.`, 404, "COUPON_NOT_FOUND");
  }
  if (row.user_id !== userId) {
    throw new AppError("This coupon belongs to a different account.", 403, "COUPON_FORBIDDEN");
  }
  if (row.used_at) {
    throw new AppError("This coupon has already been used.", 409, "COUPON_USED");
  }
  if (Date.parse(row.expires_at) <= Date.now()) {
    throw new AppError("This coupon has expired.", 409, "COUPON_EXPIRED");
  }
  if (subtotal < row.min_order) {
    const amountNeeded = Math.max(0, row.min_order - subtotal);
    throw new AppError(
      `Minimum order of ₹${row.min_order} required to apply ${row.code}. Add ₹${amountNeeded} more to unlock this coupon.`,
      400,
      "COUPON_MIN_ORDER",
      { min_order: row.min_order, subtotal, amount_needed: amountNeeded }
    );
  }

  let discount =
    row.discount_type === "PERCENT"
      ? Math.round((subtotal * row.discount_value) / 100)
      : row.discount_value;
  if (row.max_discount !== null) {
    discount = Math.min(discount, row.max_discount);
  }
  discount = Math.min(discount, subtotal);

  return {
    coupon: { ...row, is_expired: false, is_usable: true },
    discountRupees: discount,
  };
}
