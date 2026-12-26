import { NextResponse } from "next/server";
import { z } from "zod";
import { getViewerUser, jsonError } from "@/lib/http";
import {
  addToCart,
  clearCart,
  updateCartItemQuantity,
  viewCart,
} from "@/lib/services/orders.service";
import { getCityWeather } from "@/lib/services/weather.service";

export async function GET(req: Request) {
  try {
    const user = await getViewerUser(req);
    const weather = await getCityWeather(user.city);
    return NextResponse.json({ cart: viewCart(user, { isRaining: Boolean(weather.isRaining) }) });
  } catch (err) {
    return jsonError(err);
  }
}

const addSchema = z.object({
  dish_id: z.string().min(1),
  quantity: z.number().int().positive().max(50).optional(),
  replace_cart: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const user = await getViewerUser(req);
    const body = addSchema.parse(await req.json());
    const cart = addToCart(user, {
      dishId: body.dish_id,
      quantity: body.quantity ?? 1,
      replaceCartIfDifferentRestaurant: body.replace_cart ?? false,
    });
    return NextResponse.json({ cart });
  } catch (err) {
    return jsonError(err);
  }
}

const patchSchema = z.object({
  dish_id: z.string().min(1),
  quantity: z.number().int().min(0).max(50),
});

export async function PATCH(req: Request) {
  try {
    const user = await getViewerUser(req);
    const body = patchSchema.parse(await req.json());
    const cart = updateCartItemQuantity(user, body.dish_id, body.quantity);
    return NextResponse.json({ cart });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await getViewerUser(req);
    return NextResponse.json({ cart: clearCart(user) });
  } catch (err) {
    return jsonError(err);
  }
}
