import { NextResponse } from "next/server";
import { z } from "zod";
import { getViewerUser, jsonError } from "@/lib/http";
import {
  getCoinBalance,
  listCoupons,
  listLedger,
  listRedemptions,
  listRewardTiers,
  redeemRewardTier,
} from "@/lib/services/rewards.service";

export async function GET(req: Request) {
  try {
    const user = await getViewerUser(req);
    return NextResponse.json({
      balance: getCoinBalance(user.id),
      ledger: listLedger(user.id),
      tiers: listRewardTiers(user.role === "admin"),
      coupons: listCoupons(user.id),
      redemptions: listRedemptions(user.id),
    });
  } catch (err) {
    return jsonError(err);
  }
}

const redeemSchema = z.object({
  tier_id: z.string().min(1),
  idempotency_key: z.string().min(6).max(120),
});

export async function POST(req: Request) {
  try {
    const user = await getViewerUser(req);
    const body = redeemSchema.parse(await req.json());
    const result = redeemRewardTier(user.id, body.tier_id, body.idempotency_key);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
