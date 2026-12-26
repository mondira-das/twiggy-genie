import { NextResponse } from "next/server";
import { DIETS, VEG_TYPES, type Diet, type VegType } from "@/lib/constants";
import { getViewerUser, jsonError } from "@/lib/http";
import {
  getOtherCityCountsForQuery,
  resolveFuzzySearchTerm,
  searchDishes,
} from "@/lib/services/catalog.service";

export async function GET(req: Request) {
  try {
    const user = await getViewerUser(req);
    const url = new URL(req.url);

    const dietParam = url.searchParams.get("diet");
    const applyProfile = url.searchParams.get("applyProfile") !== "false";

    const diet: Diet | undefined =
      dietParam && DIETS.includes(dietParam as Diet)
        ? (dietParam as Diet)
        : applyProfile
        ? user.diet
        : undefined;

    const vegTypeParam = url.searchParams.get("vegType");
    const vegTypes: VegType[] | undefined =
      vegTypeParam && VEG_TYPES.includes(vegTypeParam as VegType)
        ? [vegTypeParam as VegType]
        : undefined;

    const excludeParam = url.searchParams.get("excludeAllergens");
    const excludeAllergens =
      excludeParam !== null
        ? excludeParam
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : applyProfile
        ? user.allergens
        : [];

    const sortParam = url.searchParams.get("sort");
    const sort =
      sortParam === "price_asc" ||
      sortParam === "price_desc" ||
      sortParam === "prep_asc" ||
      sortParam === "eta_asc"
        ? sortParam
        : "rating";

    const rawQuery = url.searchParams.get("q")?.trim() || undefined;
    const city = url.searchParams.get("city")?.trim() || undefined;

    const baseArgs = {
      city,
      cuisine: url.searchParams.get("cuisine") || undefined,
      diet,
      vegTypes,
      jainOnly: url.searchParams.get("jainOnly") === "true",
      excludeAllergens,
      maxPrice: url.searchParams.get("maxPrice") ? Number(url.searchParams.get("maxPrice")) : undefined,
      minRating: url.searchParams.get("minRating") ? Number(url.searchParams.get("minRating")) : undefined,
      maxPrepMinutes: url.searchParams.get("maxPrep") ? Number(url.searchParams.get("maxPrep")) : undefined,
      maxEtaMinutes: url.searchParams.get("maxEta") ? Number(url.searchParams.get("maxEta")) : undefined,
      maxSpice:
        url.searchParams.get("maxSpice") !== null && url.searchParams.get("maxSpice") !== ""
          ? Number(url.searchParams.get("maxSpice"))
          : undefined,
      openOnly: url.searchParams.get("openOnly") === "true",
      enforceClosingHours: url.searchParams.get("openOnly") === "true",
      limit: url.searchParams.get("limit") ? Number(url.searchParams.get("limit")) : 24,
      offset: url.searchParams.get("offset") ? Number(url.searchParams.get("offset")) : 0,
      sort,
      userLat: user.lat,
      userLng: user.lng,
    } as const;

    let result = searchDishes({ ...baseArgs, query: rawQuery });
    let resolvedQuery: string | null = null;

    if (result.total === 0 && rawQuery) {
      const suggestion = resolveFuzzySearchTerm(rawQuery);
      if (suggestion) {
        const fuzzyResult = searchDishes({ ...baseArgs, query: suggestion });
        if (fuzzyResult.total > 0) {
          result = fuzzyResult;
          resolvedQuery = suggestion;
        }
      }
    }

    let otherCityMatches: Array<{ city: string; count: number }> = [];
    const lookupTerm = resolvedQuery || rawQuery;
    if (result.total === 0 && lookupTerm && city) {
      otherCityMatches = getOtherCityCountsForQuery(lookupTerm, city, "dishes");
    }

    return NextResponse.json({
      ...result,
      resolved_query: resolvedQuery,
      other_city_matches: otherCityMatches,
      applied_filters: {
        diet: diet ?? "all",
        exclude_allergens: excludeAllergens,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
