import { getDb } from "@/db";
import { estimateDeliveryEta } from "@/lib/geo";
import { getRestaurantClosingInfo, type ClosingInfo } from "@/lib/hours";
import { getDishImageUrl, getRestaurantImageUrl } from "@/lib/images";
import { getDishDetailMeta, type DishDetailMeta } from "@/lib/nutrition";
import { AppError } from "@/lib/security";
import type { Allergen, Diet, VegType } from "@/lib/constants";

export interface RestaurantDTO {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
  injection_flagged: boolean;
  image_url: string;
  image_is_editorial: boolean;
  closing_info: ClosingInfo;
  has_veg: boolean;
  has_nonveg: boolean;
  is_pure_veg: boolean;
  has_jain: boolean;
  eta_minutes?: number;
  distance_km?: number;
  avg_price?: number;
  dish_count?: number;
  matched_dish_count?: number;
  matched_dish_names?: string[];
  offer_label?: string | null;
}

export interface DishDTO {
  id: string;
  restaurant_id: string;
  restaurant_name?: string;
  restaurant_city?: string;
  restaurant_cuisine?: string;
  restaurant_is_open?: boolean;
  restaurant_rating?: number;
  restaurant_open_hours?: string;
  restaurant_closing_info?: ClosingInfo;
  name: string;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: Allergen[];
  price: number;
  prep_minutes: number;
  rating: number;
  image_url: string;
  image_is_editorial: boolean;
  eta_minutes?: number;
  distance_km?: number;
  matches_query?: boolean;
  diet_status?: "VERIFIED";
  allergens_status?: "VERIFIED";
  spice_status?: "VERIFIED";
  details?: DishDetailMeta;
}

interface RawRestRow {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: number;
  price_band: number;
  injection_flagged: number;
  avg_price?: number;
  dish_count?: number;
  veg_count?: number;
  nonveg_count?: number;
  egg_count?: number;
  jain_count?: number;
  min_prep?: number;
}

interface RawDishRow {
  id: string;
  restaurant_id: string;
  restaurant_name?: string;
  restaurant_city?: string;
  restaurant_cuisine?: string;
  restaurant_is_open?: number;
  restaurant_rating?: number;
  restaurant_open_hours?: string;
  restaurant_lat?: number;
  restaurant_lng?: number;
  name: string;
  veg_type: VegType;
  jain_friendly: number;
  spice_level: number;
  allergens_json: string;
  price: number;
  prep_minutes: number;
  rating: number;
}

export function isDishAllowedForDiet(
  dish: { veg_type: VegType; jain_friendly: boolean },
  diet: Diet | null | undefined
): boolean {
  if (!diet || diet === "nonveg") return true;
  if (diet === "egg") return dish.veg_type === "veg" || dish.veg_type === "egg";
  if (diet === "veg") return dish.veg_type === "veg";
  if (diet === "jain") return dish.veg_type === "veg" && dish.jain_friendly;
  return true;
}

export function findAllergenConflicts(
  dishAllergens: string[],
  userAllergens: string[] | null | undefined
): string[] {
  if (!userAllergens || userAllergens.length === 0) return [];
  const forbidden = new Set(userAllergens.map((a) => a.toLowerCase()));
  return dishAllergens.filter((a) => forbidden.has(a.toLowerCase()));
}

function mapRest(
  r: RawRestRow,
  userLat?: number,
  userLng?: number,
  matchedDishNames?: string[],
  offerLabel?: string | null
): RestaurantDTO {
  const closingInfo = getRestaurantClosingInfo(r.open_hours, Boolean(r.is_open));
  const vegCount = r.veg_count ?? 0;
  const nonvegCount = r.nonveg_count ?? 0;
  const eggCount = r.egg_count ?? 0;
  const totalDishCount = r.dish_count ?? 0;
  const dto: RestaurantDTO = {
    id: r.id,
    name: r.name,
    city: r.city,
    cuisine: r.cuisine,
    description: r.description,
    lat: r.lat,
    lng: r.lng,
    rating: r.rating,
    open_hours: r.open_hours,
    is_open: Boolean(r.is_open),
    price_band: r.price_band,
    injection_flagged: Boolean(r.injection_flagged),
    image_url: getRestaurantImageUrl(r.cuisine,r.id),
    image_is_editorial: true,
    closing_info: closingInfo,
    has_veg: vegCount > 0,
    has_nonveg: nonvegCount > 0 || eggCount > 0,
    is_pure_veg: totalDishCount > 0 && nonvegCount === 0 && eggCount === 0,
    has_jain: (r.jain_count ?? 0) > 0,
    avg_price: r.avg_price ? Math.round(r.avg_price) : undefined,
    dish_count: totalDishCount,
    matched_dish_count: matchedDishNames ? matchedDishNames.length : undefined,
    matched_dish_names: matchedDishNames,
    offer_label: offerLabel ?? null,
  };
  if (userLat !== undefined && userLng !== undefined) {
    const prepBase = r.min_prep ? Math.min(24, Math.max(12, Math.round(r.min_prep + 4))) : 18;
    const eta = estimateDeliveryEta(prepBase, r.lat, r.lng, userLat, userLng);
    dto.eta_minutes = eta.etaMinutes;
    dto.distance_km = eta.distanceKm;
  }
  return dto;
}

export function mapDish(
  d: RawDishRow,
  userLat?: number,
  userLng?: number,
  includeDetails = false,
  matchesQuery = false
): DishDTO {
  let allergens: Allergen[] = [];
  try {
    allergens = JSON.parse(d.allergens_json || "[]");
  } catch {
    allergens = [];
  }
  const restOpenHours = d.restaurant_open_hours;
  const closingInfo =
    restOpenHours && d.restaurant_is_open !== undefined
      ? getRestaurantClosingInfo(restOpenHours, Boolean(d.restaurant_is_open))
      : undefined;

  const dto: DishDTO = {
    id: d.id,
    restaurant_id: d.restaurant_id,
    restaurant_name: d.restaurant_name,
    restaurant_city: d.restaurant_city,
    restaurant_cuisine: d.restaurant_cuisine,
    restaurant_is_open:
      d.restaurant_is_open !== undefined ? Boolean(d.restaurant_is_open) : undefined,
    restaurant_rating: d.restaurant_rating,
    restaurant_open_hours: restOpenHours,
    restaurant_closing_info: closingInfo,
    name: d.name,
    veg_type: d.veg_type,
    jain_friendly: Boolean(d.jain_friendly),
    spice_level: d.spice_level,
    allergens,
    price: d.price,
    prep_minutes: d.prep_minutes,
    rating: d.rating,
    image_url: getDishImageUrl(d.name, d.restaurant_cuisine, d.id),
    image_is_editorial: true,
    matches_query: matchesQuery,
    diet_status: "VERIFIED",
    allergens_status: "VERIFIED",
    spice_status: "VERIFIED",
  };
  if (
    userLat !== undefined &&
    userLng !== undefined &&
    d.restaurant_lat !== undefined &&
    d.restaurant_lng !== undefined
  ) {
    const eta = estimateDeliveryEta(
      d.prep_minutes,
      d.restaurant_lat,
      d.restaurant_lng,
      userLat,
      userLng
    );
    dto.eta_minutes = eta.etaMinutes;
    dto.distance_km = eta.distanceKm;
  }
  if (includeDetails) {
    dto.details = getDishDetailMeta(d.name);
  }
  return dto;
}

export interface SearchRestaurantsParams {
  query?: string;
  city?: string;
  cuisine?: string;
  minRating?: number;
  maxPriceBand?: number;
  maxPrice?: number;
  maxEtaMinutes?: number;
  diet?: Diet;
  vegType?: VegType;
  jainOnly?: boolean;
  excludeAllergens?: string[];
  openOnly?: boolean;
  sort?: "rating" | "eta_asc" | "price_asc" | "price_desc";
  limit?: number;
  offset?: number;
  userLat?: number;
  userLng?: number;
  userId?: string;
}

function getBestActiveOfferLabel(userId?: string): string | null {
  if (!userId) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT title FROM coupons
       WHERE user_id = ? AND used_at IS NULL AND expires_at > ?
       ORDER BY discount_value DESC LIMIT 1`
    )
    .get(userId, new Date().toISOString()) as { title: string } | undefined;
  return row ? `Coupon ready: ${row.title}` : null;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

let cachedCatalogTerms: string[] | null = null;
function getCatalogSearchTerms(): string[] {
  if (cachedCatalogTerms) return cachedCatalogTerms;
  const db = getDb();
  const terms = new Set<string>();
  const dishRows = db.prepare("SELECT DISTINCT name FROM dishes").all() as Array<{ name: string }>;
  for (const r of dishRows) {
    terms.add(r.name.replace(/\s*\([^)]*\)\s*$/, "").trim().toLowerCase());
  }
  const restRows = db.prepare("SELECT DISTINCT name, cuisine FROM restaurants").all() as Array<{ name: string; cuisine: string }>;
  for (const r of restRows) {
    terms.add(r.name.trim().toLowerCase());
    terms.add(r.cuisine.trim().toLowerCase());
  }
  cachedCatalogTerms = [...terms];
  return cachedCatalogTerms;
}

/**
 * Finds the closest real dish/cuisine/restaurant name in the database when a user
 * makes a small typo (e.g. "chole bahtura" -> "chole bhature", "briyani" -> "biryani").
 * Never invents names — only returns terms that genuinely exist in the dataset.
 */
export function resolveFuzzySearchTerm(rawQuery: string): string | null {
  const q = rawQuery.trim().toLowerCase();
  if (q.length < 4) return null;
  const terms = getCatalogSearchTerms();
  let best: { term: string; dist: number; ratio: number } | null = null;
  for (const term of terms) {
    // Allow matching full multi-word terms OR single words inside a term
    const maxLen = Math.max(q.length, term.length);
    const maxAllowed = Math.min(3, Math.max(1, Math.floor(maxLen * 0.34)));
    if (Math.abs(q.length - term.length) <= maxAllowed) {
      const dist = levenshtein(q, term);
      if (dist > 0 && dist <= maxAllowed) {
        const ratio = dist / maxLen;
        if (!best || ratio < best.ratio || (ratio === best.ratio && dist < best.dist)) {
          best = { term, dist, ratio };
        }
      }
    }
    if (!q.includes(" ")) {
      for (const word of term.split(/\s+/)) {
        if (word.length < 4) continue;
        const wMax = Math.max(q.length, word.length);
        const wAllow = Math.min(2, Math.max(1, Math.floor(wMax * 0.34)));
        if (Math.abs(q.length - word.length) <= wAllow) {
          const dist = levenshtein(q, word);
          if (dist > 0 && dist <= wAllow) {
            const ratio = dist / wMax;
            if (!best || ratio < best.ratio || (ratio === best.ratio && dist < best.dist)) {
              best = { term: word, dist, ratio };
            }
          }
        }
      }
    }
  }
  return best?.term ?? null;
}

export function getOtherCityCountsForQuery(
  rawQuery: string,
  excludeCity?: string,
  mode: "restaurants" | "dishes" = "restaurants"
): Array<{ city: string; count: number }> {
  const q = rawQuery.trim();
  if (!q) return [];
  const db = getDb();
  const qLike = `%${q}%`;
  const rows =
    mode === "restaurants"
      ? (db
          .prepare(`
            SELECT r.city, COUNT(DISTINCT r.id) as count
            FROM restaurants r
            WHERE EXISTS (SELECT 1 FROM dishes d WHERE d.restaurant_id = r.id AND d.name LIKE ?)
               OR LOWER(r.cuisine) = LOWER(?)
            GROUP BY r.city
            ORDER BY count DESC, r.city ASC
          `)
          .all(qLike, q) as Array<{ city: string; count: number }>)
      : (db
          .prepare(`
            SELECT r.city, COUNT(d.id) as count
            FROM dishes d
            JOIN restaurants r ON r.id = d.restaurant_id
            WHERE d.name LIKE ? OR LOWER(r.cuisine) = LOWER(?)
            GROUP BY r.city
            ORDER BY count DESC, r.city ASC
          `)
          .all(qLike, q) as Array<{ city: string; count: number }>);

  return excludeCity
    ? rows.filter((r) => r.city.toLowerCase() !== excludeCity.trim().toLowerCase())
    : rows;
}

export function getNameOnlyMatchesInCity(
  rawQuery: string,
  city?: string
): Array<{ id: string; name: string; cuisine: string }> {
  const q = rawQuery.trim();
  if (!q || !city?.trim()) return [];
  const db = getDb();
  const qLike = `%${q}%`;
  return db
    .prepare(`
      SELECT r.id, r.name, r.cuisine
      FROM restaurants r
      WHERE LOWER(r.city) = LOWER(?)
        AND r.name LIKE ?
        AND NOT EXISTS (SELECT 1 FROM dishes d WHERE d.restaurant_id = r.id AND d.name LIKE ?)
      LIMIT 3
    `)
    .all(city.trim(), qLike, qLike) as Array<{ id: string; name: string; cuisine: string }>;
}

export function searchRestaurants(params: SearchRestaurantsParams = {}): {
  restaurants: RestaurantDTO[];
  total: number;
} {
  const db = getDb();
  const where: string[] = [];
  const args: Array<string | number> = [];
  const rawQuery = params.query?.trim() || "";
  const qLower = rawQuery.toLowerCase();

  if (rawQuery) {
    const qLike = `%${rawQuery}%`;
    // Match restaurant name, cuisine, city, description (inert text search only), OR dish names in its menu!
    where.push(
      `(r.name LIKE ? OR r.cuisine LIKE ? OR r.city LIKE ? OR r.description LIKE ? OR EXISTS (SELECT 1 FROM dishes d2 WHERE d2.restaurant_id = r.id AND d2.name LIKE ?))`
    );
    args.push(qLike, qLike, qLike, qLike, qLike);
  }
  if (params.city?.trim()) {
    where.push("LOWER(r.city) = LOWER(?)");
    args.push(params.city.trim());
  }
  if (params.cuisine?.trim()) {
    where.push("LOWER(r.cuisine) = LOWER(?)");
    args.push(params.cuisine.trim());
  }
  if (params.minRating !== undefined) {
    where.push("r.rating >= ?");
    args.push(params.minRating);
  }
  if (params.maxPriceBand !== undefined) {
    where.push("r.price_band <= ?");
    args.push(params.maxPriceBand);
  }
  if (params.openOnly) {
    where.push("r.is_open = 1");
  }
  if (params.jainOnly) {
    where.push("EXISTS (SELECT 1 FROM dishes d3 WHERE d3.restaurant_id = r.id AND d3.veg_type = 'veg' AND d3.jain_friendly = 1)");
  } else if (params.vegType === "veg" || params.diet === "veg") {
    where.push("EXISTS (SELECT 1 FROM dishes d3 WHERE d3.restaurant_id = r.id AND d3.veg_type = 'veg')");
  } else if (params.vegType === "nonveg") {
    where.push("EXISTS (SELECT 1 FROM dishes d3 WHERE d3.restaurant_id = r.id AND d3.veg_type = 'nonveg')");
  } else if (params.vegType === "egg") {
    where.push("EXISTS (SELECT 1 FROM dishes d3 WHERE d3.restaurant_id = r.id AND d3.veg_type = 'egg')");
  } else if (params.diet === "jain") {
    where.push("EXISTS (SELECT 1 FROM dishes d3 WHERE d3.restaurant_id = r.id AND d3.veg_type = 'veg' AND d3.jain_friendly = 1)");
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  const rows = db
    .prepare(`
      SELECT r.*,
             ds.avg_price,
             ds.dish_count,
             ds.veg_count,
             ds.nonveg_count,
             ds.egg_count,
             ds.jain_count,
             ds.min_prep
      FROM restaurants r
      LEFT JOIN (
        SELECT restaurant_id,
               AVG(price) as avg_price,
               COUNT(*) as dish_count,
               SUM(CASE WHEN veg_type = 'veg' THEN 1 ELSE 0 END) as veg_count,
               SUM(CASE WHEN veg_type = 'nonveg' THEN 1 ELSE 0 END) as nonveg_count,
               SUM(CASE WHEN veg_type = 'egg' THEN 1 ELSE 0 END) as egg_count,
               SUM(CASE WHEN veg_type = 'veg' AND jain_friendly = 1 THEN 1 ELSE 0 END) as jain_count,
               MIN(prep_minutes) as min_prep
        FROM dishes
        GROUP BY restaurant_id
      ) ds ON ds.restaurant_id = r.id
      ${whereSql}
    `)
    .all(...args) as unknown as RawRestRow[];

  const offerLabel = getBestActiveOfferLabel(params.userId);

  // Lookup matching dish names when a search query is active
  const matchedByRest = new Map<string, string[]>();
  if (rawQuery) {
    const qLike = `%${rawQuery}%`;
    const dishMatches = db
      .prepare(
        "SELECT restaurant_id, name FROM dishes WHERE name LIKE ? ORDER BY rating DESC"
      )
      .all(qLike) as Array<{ restaurant_id: string; name: string }>;
    for (const dm of dishMatches) {
      const list = matchedByRest.get(dm.restaurant_id) ?? [];
      const cleanName = dm.name.replace(/\s*\([^)]*\)\s*$/, "");
      if (!list.includes(cleanName)) list.push(cleanName);
      matchedByRest.set(dm.restaurant_id, list);
    }
  }

  let mapped = rows.map((r) =>
    mapRest(r, params.userLat, params.userLng, matchedByRest.get(r.id), offerLabel)
  );

  // If the query is a food/dish search that matches actual menu dishes across restaurants
  // (and is NOT an exact restaurant name match), exclude unrelated restaurants that only mention
  // the word in their name/description without actually serving that dish.
  if (rawQuery && matchedByRest.size > 0) {
    const exactOrFullNameHit = mapped.some(
      (r) =>
        r.name.toLowerCase() === qLower ||
        (qLower.includes(" ") && r.name.toLowerCase().includes(qLower)) ||
        /\d+/.test(qLower)
    );
    if (!exactOrFullNameHit) {
      mapped = mapped.filter(
        (r) =>
          (r.matched_dish_count ?? 0) > 0 ||
          r.cuisine.toLowerCase() === qLower
      );
    }
  }

  // Strict server-side post-filters
  if (params.maxEtaMinutes !== undefined) {
    mapped = mapped.filter(
      (r) => r.eta_minutes !== undefined && r.eta_minutes <= params.maxEtaMinutes!
    );
  }
  if (params.maxPrice !== undefined) {
    mapped = mapped.filter(
      (r) => r.avg_price !== undefined && r.avg_price <= params.maxPrice!
    );
  }
  if (params.openOnly) {
    mapped = mapped.filter((r) => r.closing_info.isOpenNow);
  }

  // Relevance + explicit sorting
  const sort = params.sort || "rating";
  mapped.sort((a, b) => {
    // Open restaurants first
    if (a.closing_info.isOpenNow !== b.closing_info.isOpenNow) {
      return a.closing_info.isOpenNow ? -1 : 1;
    }
    if (rawQuery && sort === "rating") {
      // Restaurants that actually serve matching dishes rank before name-only hits (unless full name searched)
      const aHasDishes = (a.matched_dish_count ?? 0) > 0 ? 1 : 0;
      const bHasDishes = (b.matched_dish_count ?? 0) > 0 ? 1 : 0;
      const aNameHit = a.name.toLowerCase().includes(qLower) ? 1 : 0;
      const bNameHit = b.name.toLowerCase().includes(qLower) ? 1 : 0;
      if (/\d+/.test(qLower) || qLower.includes(" ")) {
        if (aNameHit !== bNameHit) return bNameHit - aNameHit;
      }
      if (aHasDishes !== bHasDishes) return bHasDishes - aHasDishes;
      const aMatch = a.matched_dish_count ?? 0;
      const bMatch = b.matched_dish_count ?? 0;
      if (aMatch !== bMatch) return bMatch - aMatch;
    }
    if (sort === "eta_asc") {
      return (a.eta_minutes ?? 999) - (b.eta_minutes ?? 999);
    }
    if (sort === "price_asc") {
      return (a.avg_price ?? 9999) - (b.avg_price ?? 9999);
    }
    if (sort === "price_desc") {
      return (b.avg_price ?? 0) - (a.avg_price ?? 0);
    }
    return b.rating - a.rating || a.id.localeCompare(b.id);
  });

  const limit = Math.min(Math.max(params.limit ?? 24, 1), 120);
  const offset = Math.max(params.offset ?? 0, 0);

  return {
    restaurants: mapped.slice(offset, offset + limit),
    total: mapped.length,
  };
}

export function getRestaurantById(
  restaurantId: string,
  userLat?: number,
  userLng?: number
): RestaurantDTO | null {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT r.*,
             (SELECT AVG(price) FROM dishes d WHERE d.restaurant_id = r.id) as avg_price,
             (SELECT COUNT(*) FROM dishes d WHERE d.restaurant_id = r.id) as dish_count,
             (SELECT COUNT(*) FROM dishes d WHERE d.restaurant_id = r.id AND d.veg_type = 'veg') as veg_count,
             (SELECT COUNT(*) FROM dishes d WHERE d.restaurant_id = r.id AND d.veg_type = 'nonveg') as nonveg_count,
             (SELECT COUNT(*) FROM dishes d WHERE d.restaurant_id = r.id AND d.veg_type = 'egg') as egg_count,
             (SELECT COUNT(*) FROM dishes d WHERE d.restaurant_id = r.id AND d.veg_type = 'veg' AND d.jain_friendly = 1) as jain_count,
             (SELECT MIN(prep_minutes) FROM dishes d WHERE d.restaurant_id = r.id) as min_prep
      FROM restaurants r
      WHERE r.id = ?
    `)
    .get(restaurantId) as unknown as RawRestRow | undefined;
  return row ? mapRest(row, userLat, userLng) : null;
}

export interface SearchDishesParams {
  query?: string;
  city?: string;
  cuisine?: string;
  restaurantId?: string;
  diet?: Diet;
  vegTypes?: VegType[];
  jainOnly?: boolean;
  excludeAllergens?: string[];
  maxPrice?: number;
  minRating?: number;
  maxPrepMinutes?: number;
  maxEtaMinutes?: number;
  minSpice?: number;
  maxSpice?: number;
  openOnly?: boolean;
  enforceClosingHours?: boolean;
  limit?: number;
  offset?: number;
  sort?: "rating" | "price_asc" | "price_desc" | "prep_asc" | "eta_asc";
  userLat?: number;
  userLng?: number;
}

export function searchDishes(params: SearchDishesParams = {}): {
  dishes: DishDTO[];
  total: number;
} {
  const db = getDb();
  const where: string[] = [];
  const args: Array<string | number> = [];

  if (params.query?.trim()) {
    const q = `%${params.query.trim()}%`;
    where.push("(d.name LIKE ? OR r.name LIKE ? OR r.cuisine LIKE ?)");
    args.push(q, q, q);
  }
  if (params.restaurantId) {
    where.push("d.restaurant_id = ?");
    args.push(params.restaurantId);
  }
  if (params.city?.trim()) {
    where.push("LOWER(r.city) = LOWER(?)");
    args.push(params.city.trim());
  }
  if (params.cuisine?.trim()) {
    where.push("LOWER(r.cuisine) = LOWER(?)");
    args.push(params.cuisine.trim());
  }
  if (params.diet === "veg") {
    where.push("d.veg_type = 'veg'");
  } else if (params.diet === "egg") {
    where.push("d.veg_type IN ('veg', 'egg')");
  } else if (params.diet === "jain") {
    where.push("d.veg_type = 'veg' AND d.jain_friendly = 1");
  }
  if (params.vegTypes && params.vegTypes.length > 0) {
    const placeholders = params.vegTypes.map(() => "?").join(",");
    where.push(`d.veg_type IN (${placeholders})`);
    args.push(...params.vegTypes);
  }
  if (params.jainOnly) {
    where.push("d.veg_type = 'veg' AND d.jain_friendly = 1");
  }
  if (params.maxPrice !== undefined) {
    where.push("d.price <= ?");
    args.push(params.maxPrice);
  }
  if (params.minRating !== undefined) {
    where.push("d.rating >= ?");
    args.push(params.minRating);
  }
  if (params.maxPrepMinutes !== undefined) {
    where.push("d.prep_minutes <= ?");
    args.push(params.maxPrepMinutes);
  }
  if (params.minSpice !== undefined) {
    where.push("d.spice_level >= ?");
    args.push(params.minSpice);
  }
  if (params.maxSpice !== undefined) {
    where.push("d.spice_level <= ?");
    args.push(params.maxSpice);
  }
  if (params.openOnly) {
    where.push("r.is_open = 1");
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  let orderBy = "r.is_open DESC, d.rating DESC, d.id ASC";
  if (params.sort === "price_asc") orderBy = "r.is_open DESC, d.price ASC, d.rating DESC";
  if (params.sort === "price_desc") orderBy = "r.is_open DESC, d.price DESC, d.rating DESC";
  if (params.sort === "prep_asc") orderBy = "r.is_open DESC, d.prep_minutes ASC, d.rating DESC";

  const rows = db
    .prepare(`
      SELECT d.*,
             r.name as restaurant_name,
             r.city as restaurant_city,
             r.cuisine as restaurant_cuisine,
             r.is_open as restaurant_is_open,
             r.rating as restaurant_rating,
             r.open_hours as restaurant_open_hours,
             r.lat as restaurant_lat,
             r.lng as restaurant_lng
      FROM dishes d
      JOIN restaurants r ON r.id = d.restaurant_id
      ${whereSql}
      ORDER BY ${orderBy}
    `)
    .all(...args) as unknown as RawDishRow[];

  const excluded = (params.excludeAllergens ?? []).map((a) => a.toLowerCase());
  const qLower = params.query?.trim().toLowerCase() || "";
  const filtered: DishDTO[] = [];

  for (const row of rows) {
    const matchesQuery = Boolean(qLower && row.name.toLowerCase().includes(qLower));
    const dto = mapDish(row, params.userLat, params.userLng, false, matchesQuery);
    if (excluded.length > 0 && findAllergenConflicts(dto.allergens, excluded).length > 0) {
      continue;
    }
    if (
      params.openOnly &&
      params.enforceClosingHours &&
      dto.restaurant_closing_info &&
      !dto.restaurant_closing_info.isOpenNow
    ) {
      continue;
    }
    if (
      params.maxEtaMinutes !== undefined &&
      dto.eta_minutes !== undefined &&
      dto.eta_minutes > params.maxEtaMinutes
    ) {
      continue;
    }
    filtered.push(dto);
  }

  if (params.sort === "eta_asc") {
    filtered.sort((a, b) => (a.eta_minutes ?? 999) - (b.eta_minutes ?? 999));
  }

  const limit = Math.min(Math.max(params.limit ?? 24, 1), 200);
  const offset = Math.max(params.offset ?? 0, 0);

  return {
    dishes: filtered.slice(offset, offset + limit),
    total: filtered.length,
  };
}

export function getMenu(
  restaurantId: string,
  opts: {
    diet?: Diet;
    excludeAllergens?: string[];
    query?: string;
    userLat?: number;
    userLng?: number;
  } = {}
): {
  restaurant: RestaurantDTO;
  dishes: DishDTO[];
  matched_dishes: DishDTO[];
  other_dishes: DishDTO[];
  query_applied: string | null;
  filtered_out_count: number;
} {
  const restaurant = getRestaurantById(restaurantId, opts.userLat, opts.userLng);
  if (!restaurant) {
    throw new AppError(`Restaurant '${restaurantId}' not found.`, 404, "RESTAURANT_NOT_FOUND");
  }

  const allRes = searchDishes({
    restaurantId,
    limit: 200,
    userLat: opts.userLat,
    userLng: opts.userLng,
  });

  const safeRes =
    !opts.diet && (!opts.excludeAllergens || opts.excludeAllergens.length === 0)
      ? allRes
      : searchDishes({
          restaurantId,
          diet: opts.diet,
          excludeAllergens: opts.excludeAllergens,
          limit: 200,
          userLat: opts.userLat,
          userLng: opts.userLng,
        });

  const q = opts.query?.trim() || "";
  const qLower = q.toLowerCase();

  let matched: DishDTO[] = [];
  let others: DishDTO[] = safeRes.dishes;
  let ordered: DishDTO[] = safeRes.dishes;

  // Dynamic search-aware menu reordering (never permanently persisted!)
  if (qLower) {
    matched = safeRes.dishes
      .filter((d) => d.name.toLowerCase().includes(qLower))
      .map((d) => ({ ...d, matches_query: true }));
    others = safeRes.dishes
      .filter((d) => !d.name.toLowerCase().includes(qLower))
      .map((d) => ({ ...d, matches_query: false }));
    ordered = [...matched, ...others];
  }

  return {
    restaurant,
    dishes: ordered,
    matched_dishes: matched,
    other_dishes: others,
    query_applied: q || null,
    filtered_out_count: allRes.total - safeRes.total,
  };
}

export function getDishById(
  dishId: string,
  userLat?: number,
  userLng?: number
): DishDTO | null {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT d.*,
             r.name as restaurant_name,
             r.city as restaurant_city,
             r.cuisine as restaurant_cuisine,
             r.is_open as restaurant_is_open,
             r.rating as restaurant_rating,
             r.open_hours as restaurant_open_hours,
             r.lat as restaurant_lat,
             r.lng as restaurant_lng
      FROM dishes d
      JOIN restaurants r ON r.id = d.restaurant_id
      WHERE d.id = ?
    `)
    .get(dishId) as unknown as RawDishRow | undefined;
  return row ? mapDish(row, userLat, userLng, true) : null;
}

export function findSafeAlternatives(
  targetDish: { name: string; restaurant_city?: string; spice_level?: number },
  user: { diet: Diet; allergens: string[]; city: string; lat: number; lng: number },
  opts: { lessSpicy?: boolean; limit?: number } = {}
): DishDTO[] {
  const res = searchDishes({
    city: targetDish.restaurant_city || user.city,
    diet: user.diet,
    excludeAllergens: user.allergens,
    openOnly: true,
    maxSpice:
      opts.lessSpicy && targetDish.spice_level !== undefined
        ? Math.max(0, targetDish.spice_level - 1)
        : undefined,
    limit: opts.limit ?? 5,
    userLat: user.lat,
    userLng: user.lng,
  });
  return res.dishes;
}
