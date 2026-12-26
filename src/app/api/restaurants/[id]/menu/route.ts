import { NextResponse } from "next/server";
import { getViewerUser, jsonError } from "@/lib/http";
import { getMenu } from "@/lib/services/catalog.service";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getViewerUser(req);
    const url = new URL(req.url);
    const respectProfile = url.searchParams.get("respectProfile") !== "false";
    const query = url.searchParams.get("q") || undefined;

    const menu = getMenu(id, {
      diet: respectProfile ? user.diet : undefined,
      excludeAllergens: respectProfile ? user.allergens : undefined,
      query,
      userLat: user.lat,
      userLng: user.lng,
    });
    return NextResponse.json(menu);
  } catch (err) {
    return jsonError(err);
  }
}
