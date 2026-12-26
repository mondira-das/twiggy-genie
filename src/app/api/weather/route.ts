import { NextResponse } from "next/server";
import { getViewerUser, jsonError } from "@/lib/http";
import { getCityWeather } from "@/lib/services/weather.service";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const user = await getViewerUser(req);
    const city = url.searchParams.get("city") || user.city;
    const weather = await getCityWeather(city);
    return NextResponse.json(weather);
  } catch (err) {
    return jsonError(err);
  }
}
