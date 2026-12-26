import { NextResponse } from "next/server";
import { z } from "zod";
import { getViewerUser, jsonError } from "@/lib/http";
import {
  listNotifications,
  listOrdersForUser,
  placeOrder,
  previewOrderWithWeather,
  reorderFromPastOrder,
} from "@/lib/services/orders.service";

export async function GET(req: Request) {
  try {
    const user = await getViewerUser(req);
    const orders = listOrdersForUser(user);
    const notifications = listNotifications(user.id);
    return NextResponse.json({ orders, notifications });
  } catch (err) {
    return jsonError(err);
  }
}

const postSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("preview"),
    coupon_code: z.string().optional().nullable(),
    delivery_address: z.string().optional().nullable(),
    delivery_instruction: z.string().max(80).optional().nullable(),
    custom_instruction: z.string().max(240).optional().nullable(),
    cutlery_needed: z.boolean().optional(),
    napkins_needed: z.boolean().optional(),
    contactless: z.boolean().optional(),
    payment_method: z.enum(["cod", "upi_demo"]).optional(),
    tip_amount: z.number().min(0).max(5000).optional(),
  }),
  z.object({
    action: z.literal("place"),
    confirmation_id: z.string().min(1),
    confirm_high_value: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("reorder"),
    order_id: z.string().min(1),
  }),
]);

export async function POST(req: Request) {
  try {
    const user = await getViewerUser(req);
    const body = postSchema.parse(await req.json());
    if (body.action === "preview") {
      const preview = await previewOrderWithWeather(user, {
        couponCode: body.coupon_code,
        deliveryAddress: body.delivery_address,
        preferences: {
          deliveryInstruction: body.delivery_instruction,
          customInstruction: body.custom_instruction,
          cutleryNeeded: body.cutlery_needed,
          napkinsNeeded: body.napkins_needed,
          contactless: body.contactless,
          paymentMethod: body.payment_method,
          tipAmount: body.tip_amount ?? 0,
        },
      });
      return NextResponse.json({ preview });
    }
    if (body.action === "reorder") {
      const cart = reorderFromPastOrder(user, body.order_id);
      return NextResponse.json({ cart });
    }
    const order = placeOrder(user, {
      confirmationId: body.confirmation_id,
      confirmHighValue: body.confirm_high_value ?? false,
    });
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
