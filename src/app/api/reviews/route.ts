import { NextResponse } from "next/server";
import { getViewerUser, jsonError } from "@/lib/http";
import {
  createReviewWithMedia,
  getReviewCoinRates,
  listEligibleReviewOrders,
  listReviews,
} from "@/lib/services/reviews.service";

export async function GET(req: Request) {
  try {
    const user = await getViewerUser(req);
    const url = new URL(req.url);
    const mediaTypeParam = url.searchParams.get("mediaType");
    const mediaType =
      mediaTypeParam === "photo" || mediaTypeParam === "video"
        ? mediaTypeParam
        : undefined;
    const includeHidden = user.role === "admin" && url.searchParams.get("includeHidden") === "true";

    const reviews = listReviews({
      restaurantId: url.searchParams.get("restaurantId") || undefined,
      dishId: url.searchParams.get("dishId") || undefined,
      minRating: url.searchParams.get("minRating")
        ? Number(url.searchParams.get("minRating"))
        : undefined,
      mediaOnly: url.searchParams.get("mediaOnly") === "true",
      mediaType,
      includeHidden,
      viewerUserId: user.id,
    });

    return NextResponse.json({
      reviews,
      coin_rates: getReviewCoinRates(),
      eligible_orders: listEligibleReviewOrders(user.id),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await getViewerUser(req);
    const contentType = req.headers.get("content-type") || "";

    let restaurantId = "";
    let dishId: string | null = null;
    let orderId: string | null = null;
    let rating = 5;
    let title = "";
    let body = "";
    const files: File[] = [];

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      restaurantId = String(form.get("restaurant_id") || "");
      dishId = form.get("dish_id") ? String(form.get("dish_id")) : null;
      orderId = form.get("order_id") ? String(form.get("order_id")) : null;
      rating = Number(form.get("rating") || 5);
      title = String(form.get("title") || "");
      body = String(form.get("body") || "");
      for (const entry of form.getAll("media")) {
        if (entry instanceof File && entry.size > 0) {
          files.push(entry);
        }
      }
    } else {
      const json = (await req.json()) as Record<string, unknown>;
      restaurantId = String(json.restaurant_id || "");
      dishId = json.dish_id ? String(json.dish_id) : null;
      orderId = json.order_id ? String(json.order_id) : null;
      rating = Number(json.rating || 5);
      title = String(json.title || "");
      body = String(json.body || "");
    }

    const result = await createReviewWithMedia(user, {
      restaurantId,
      dishId,
      orderId,
      rating,
      title,
      body,
      files,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
