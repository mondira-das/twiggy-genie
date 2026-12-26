import { NextResponse } from "next/server";
import { DIETS, VEG_TYPES, type Diet, type VegType } from "@/lib/constants";
import { getViewerUser, jsonError } from "@/lib/http";
import {
  getNameOnlyMatchesInCity,
  getOtherCityCountsForQuery,
  resolveFuzzySearchTerm,
  searchRestaurants,
} from "@/lib/services/catalog.service";

export async function GET(req: Request) {
  try {
    const user = await getViewerUser(req);
    const url = new URL(req.url);

    const sortParam = url.searchParams.get("sort");
    const sort =
      sortParam === "eta_asc" || sortParam === "price_asc" || sortParam === "price_desc"
        ? sortParam
        : "rating";

    const vegParam = url.searchParams.get("vegType");
    const vegType =
      vegParam && VEG_TYPES.includes(vegParam as VegType) ? (vegParam as VegType) : undefined;

    const dietParam = url.searchParams.get("diet");
    const diet =
      dietParam && DIETS.includes(dietParam as Diet) ? (dietParam as Diet) : undefined;

    const rawQuery = url.searchParams.get("q")?.trim() || undefined;
    const city = url.searchParams.get("city")?.trim() || undefined;
    const openOnly = url.searchParams.get("openOnly") === "true";

    const baseArgs = {
      city,
      cuisine: url.searchParams.get("cuisine") || undefined,
      minRating: url.searchParams.get("minRating")
        ? Number(url.searchParams.get("minRating"))
        : undefined,
      maxPriceBand: url.searchParams.get("maxPriceBand")
        ? Number(url.searchParams.get("maxPriceBand"))
        : undefined,
      maxPrice: url.searchParams.get("maxPrice")
        ? Number(url.searchParams.get("maxPrice"))
        : undefined,
      maxEtaMinutes: url.searchParams.get("maxEta")
        ? Number(url.searchParams.get("maxEta"))
        : undefined,
      diet,
      vegType,
      jainOnly: url.searchParams.get("jainOnly") === "true",
      openOnly,
      sort,
      limit: url.searchParams.get("limit") ? Number(url.searchParams.get("limit")) : 24,
      offset: url.searchParams.get("offset") ? Number(url.searchParams.get("offset")) : 0,
      userLat: user.lat,
      userLng: user.lng,
      userId: user.id,
    } as const;

    let result = searchRestaurants({ ...baseArgs, query: rawQuery });
    let resolvedQuery: string | null = null;
    const effectiveQuery = rawQuery;

    // Smart typo fallback (e.g. "chole bahtura" -> "chole bhature")
    if (result.total === 0 && rawQuery) {
      const suggestion = resolveFuzzySearchTerm(rawQuery);
      if (suggestion) {
        const fuzzyResult = searchRestaurants({ ...baseArgs, query: suggestion });
        if (fuzzyResult.total > 0) {
          result = fuzzyResult;
          resolvedQuery = suggestion;
        }
      }
    }

    let closedMatchCount = 0;
    if (openOnly && result.total === 0) {
      closedMatchCount = searchRestaurants({
        ...baseArgs,
        query: resolvedQuery || rawQuery,
        openOnly: false,
        limit: 1,
      }).total;
    }

    let otherCityMatches: Array<{ city: string; count: number }> = [];
    let nameOnlyMatches: Array<{ id: string; name: string; cuisine: string }> = [];
    const lookupTerm = resolvedQuery || effectiveQuery;
    if (result.total === 0 && lookupTerm && city) {
      otherCityMatches = getOtherCityCountsForQuery(lookupTerm, city, "restaurants");
      nameOnlyMatches = getNameOnlyMatchesInCity(lookupTerm, city);
    }

    return NextResponse.json({
      ...result,
      resolved_query: resolvedQuery,
      closed_match_count: closedMatchCount,
      other_city_matches: otherCityMatches,
      name_only_matches: nameOnlyMatches,
    });
  } catch (err) {
    return jsonError(err);
  }
}
