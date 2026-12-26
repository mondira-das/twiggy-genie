import { NextResponse } from "next/server";
import { z } from "zod";
import { getViewerUser, jsonError } from "@/lib/http";
import { AppError } from "@/lib/security";
import { listRewardTiers, upsertRewardTier } from "@/lib/services/rewards.service";

const tierSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2).max(80),
  description: z.string().min(4).max(240),
  coins_required: z.number().int().positive(),
  discount_rupees: z.number().int().positive(),
  min_order_rupees: z.number().int().min(0),
  expiry_days: z.number().int().positive().max(365),
  active: z.boolean(),
});

export async function GET(req: Request) {
  try {
    const user = await getViewerUser(req);
    if (user.role !== "admin") {
      throw new AppError("Admin access required.", 403, "FORBIDDEN");
    }
    return NextResponse.json({ tiers: listRewardTiers(true) });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PUT(req: Request) {
  try {
    const user = await getViewerUser(req);
    if (user.role !== "admin") {
      throw new AppError("Admin access required to update reward tiers.", 403, "FORBIDDEN");
    }
    const body = tierSchema.parse(await req.json());
    const tier = upsertRewardTier(body);
    return NextResponse.json({ tier });
  } catch (err) {
    return jsonError(err);
  }
}
