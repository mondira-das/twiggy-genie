import { NextResponse } from "next/server";
import { getViewerUser, jsonError } from "@/lib/http";
import { AppError } from "@/lib/security";
import { getDishById, getRestaurantById } from "@/lib/services/catalog.service";
import { listReviews } from "@/lib/services/reviews.service";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getViewerUser(req);
    const dish = getDishById(id, user.lat, user.lng);
    if (!dish) {
      throw new AppError(`Dish '${id}' not found.`, 404, "DISH_NOT_FOUND");
    }
    const restaurant = getRestaurantById(dish.restaurant_id, user.lat, user.lng);
    const reviews = listReviews({ dishId: dish.id, viewerUserId: user.id, limit: 10 });
    return NextResponse.json({ dish, restaurant, reviews });
  } catch (err) {
    return jsonError(err);
  }
}
