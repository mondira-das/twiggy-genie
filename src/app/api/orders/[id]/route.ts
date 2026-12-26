import { NextResponse } from "next/server";
import { z } from "zod";
import { ORDER_STATUSES } from "@/lib/constants";
import { getViewerUser, jsonError } from "@/lib/http";
import {
  advanceOrderStatus,
  cancelOrder,
  getOrderById,
} from "@/lib/services/orders.service";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getViewerUser(req);
    return NextResponse.json({ order: getOrderById(user, id) });
  } catch (err) {
    return jsonError(err);
  }
}

const patchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("cancel"),
    reason: z.string().max(200).optional(),
  }),
  z.object({
    action: z.literal("advance"),
    status: z.enum(ORDER_STATUSES).optional(),
  }),
]);

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getViewerUser(req);
    const body = patchSchema.parse(await req.json());
    if (body.action === "cancel") {
      return NextResponse.json({ order: cancelOrder(user, id, body.reason) });
    }
    return NextResponse.json({ order: advanceOrderStatus(user, id, body.status) });
  } catch (err) {
    return jsonError(err);
  }
}
