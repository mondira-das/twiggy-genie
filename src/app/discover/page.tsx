"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  Filter,
  Search,
  ShieldCheck,
  Star,
  Store,
  Utensils,
  X,
} from "lucide-react";
import {
  ALLERGEN_LABELS,
  ALLERGENS,
  CITIES,
  CUISINES,
  type Allergen,
} from "@/lib/constants";
import type { DishDTO, RestaurantDTO } from "@/lib/services/catalog.service";
import { useApp } from "@/components/AppProvider";
import { DishCard } from "@/components/DishCard";
import { RestaurantCard } from "@/components/RestaurantCard";
import { FoodImage } from "@/components/FoodImage";
import {
  DishCardSkeleton,
  RestaurantCardSkeleton,
} from "@/components/TwiggyLoader";

interface RestaurantMenuPayload {
  restaurant: RestaurantDTO;
  dishes: DishDTO[];
  matched_dishes: DishDTO[];
  other_dishes: DishDTO[];
  query_applied: string | null;
  filtered_out_count: number;
}

function DiscoverContent() {
  const sp = useSearchParams();
  const { user, selectedCity, setSelectedCity} = useApp();

  const [tab, setTab] = useState<"restaurants" | "dishes">(
    sp.get("tab") === "dishes" ? "dishes" : "restaurants"
  );
  const [query, setQuery] = useState(sp.get("q") || "");
  const [city, setCity] = useState(sp.get("city") || "");
  const [cuisine, setCuisine] = useState(sp.get("cuisine") || "");
  const [diet, setDiet] = useState<string>("");
  const [vegType, setVegType] = useState<"" | "veg" | "nonveg" | "egg">("");
  const [jainOnly, setJainOnly] = useState(sp.get("jainOnly") === "true");
  const [excludeAllergens, setExcludeAllergens] = useState<Allergen[]>([]);
  const [maxPrice, setMaxPrice] = useState("");
  const [minRating, setMinRating] = useState("");
  const [maxEta, setMaxEta] = useState("");
  const [maxSpice, setMaxSpice] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const [sort, setSort] = useState<"rating" | "price_asc" | "price_desc" | "eta_asc">("rating");
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(0);

  const [dishes, setDishes] = useState<DishDTO[]>([]);
  const [dishTotal, setDishTotal] = useState(0);
  const [restaurants, setRestaurants] = useState<RestaurantDTO[]>([]);
  const [restTotal, setRestTotal] = useState(0);
  const [closedMatchCount, setClosedMatchCount] = useState(0);
  const [resolvedQuery, setResolvedQuery] = useState<string | null>(null);
  const [otherCityMatches, setOtherCityMatches] = useState<Array<{ city: string; count: number }>>([]);
  const [nameOnlyMatches, setNameOnlyMatches] = useState<Array<{ id: string; name: string; cuisine: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRestMenu, setSelectedRestMenu] = useState<RestaurantMenuPayload | null>(null);
  const [menuLoading, setMenuLoading] = useState(false);

 useEffect(  () => {
    if (user) {
      setCity((c) => c || user.city);
      setExcludeAllergens((prev) => (prev.length ? prev : user.allergens));
    }
  }, [user]);

  const openMenu = useCallback(
    async (restId: string, activeQuery?: string) => {
      setMenuLoading(true);
      const qVal = (activeQuery !== undefined ? activeQuery : query).trim();
      const params = new URLSearchParams();
      if (qVal) params.set("q", qVal);
      try {
        const res = await fetch(`/api/restaurants/${restId}/menu?${params.toString()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as RestaurantMenuPayload;
          setSelectedRestMenu(data);
        }
      } finally {
        setMenuLoading(false);
      }
    },
    [query]
  );

  // Support deep-link ?restaurant=R001 from Home page
  useEffect(() => {
    const restParam = sp.get("restaurant");
    if (restParam) {
      openMenu(restParam, sp.get("q") || "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchResults = useCallback((signal?: AbortSignal) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (city) params.set("city", city);
    if (cuisine) params.set("cuisine", cuisine);
    if (openOnly) params.set("openOnly", "true");
    if (minRating) params.set("minRating", minRating);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (maxEta) params.set("maxEta", maxEta);
    if (vegType) params.set("vegType", vegType);
    if (jainOnly) params.set("jainOnly", "true");
    params.set("sort", sort);
    params.set("offset", String(page * 18));
    params.set("limit" , "18");

    if (tab === "dishes") {
      params.set("diet", diet || user?.diet || "nonveg");
      params.set("excludeAllergens", excludeAllergens.join(","));
      if (maxSpice !== "") params.set("maxSpice", maxSpice);
      params.set("applyProfile", "false");

      fetch(`/api/dishes?${params.toString()}`, { cache: "no-store", signal })
        .then((r) => r.json())
        .then((d: { dishes: DishDTO[]; total: number; resolved_query?: string | null; other_city_matches?: Array<{ city: string; count: number }> }) => {
          setDishes(d.dishes || []);
          setDishTotal(d.total || 0);
          setResolvedQuery(d.resolved_query ?? null);
          setOtherCityMatches(d.other_city_matches || []);
          setNameOnlyMatches([]);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      if (diet) params.set("diet", diet);
      fetch(`/api/restaurants?${params.toString()}`, { cache: "no-store", signal })
        .then((r) => r.json())
        .then((d: { restaurants: RestaurantDTO[]; total: number; closed_match_count?: number; resolved_query?: string | null; other_city_matches?: Array<{ city: string; count: number }>; name_only_matches?: Array<{ id: string; name: string; cuisine: string }> }) => {
          setRestaurants(d.restaurants || []);
          setRestTotal(d.total || 0);
          setClosedMatchCount(d.closed_match_count || 0);
          setResolvedQuery(d.resolved_query ?? null);
          setOtherCityMatches(d.other_city_matches || []);
          setNameOnlyMatches(d.name_only_matches || []);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [tab, query, city, cuisine, diet, vegType, jainOnly, excludeAllergens, maxPrice, minRating, maxEta, maxSpice, openOnly, sort, page, user?.diet]);

  useEffect(() => {
    const controller = new AbortController();
    const t = setTimeout(() => fetchResults(controller.signal), 220);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [fetchResults]);

  // If user clears or changes search while viewing a restaurant menu, dynamically update its menu order!
  useEffect(() => {
    if (!selectedRestMenu) return;
    const t = setTimeout(() => {
      openMenu(selectedRestMenu.restaurant.id, query);
    }, 220);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const toggleAllergen = (a: Allergen) => {
    setPage(0);
    setExcludeAllergens((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  const totalItems = tab === "dishes" ? dishTotal : restTotal;
  const totalPages = Math.max(1, Math.ceil(totalItems / 18));

  return (
    <div className="space-y-5 twiggy-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1
            className="text-3xl font-bold text-charcoal"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Discover Food
          </h1>
          <p className="text-sm text-muted">
            Search restaurants by name, dish, or cuisine — real backend filters &amp; closing times.
          </p>
        </div>

        <div className="inline-flex rounded-2xl border border-sand-border bg-ivory p-1">
          <button
            type="button"
            onClick={() => {
              setTab("restaurants");
              setPage(0);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold min-h-[40px] ${
              tab === "restaurants" ? "bg-burgundy text-white" : "text-muted hover:text-charcoal"
            }`}
          >
            <Store className="h-3.5 w-3.5" /> Restaurants
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("dishes");
              setPage(0);
              setSelectedRestMenu(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold min-h-[40px] ${
              tab === "dishes" ? "bg-burgundy text-white" : "text-muted hover:text-charcoal"
            }`}
          >
            <Utensils className="h-3.5 w-3.5" /> Dishes
          </button>
        </div>
      </div>

      {/* Search, Filters & Sort Bar */}
      <div className="twiggy-card p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value); 
                setPage(0);
              }}
              placeholder="Search 'Biryani', 'Chaat Hub 1', 'North Indian'..."
              aria-label="Search restaurants or dishes"
              className="w-full rounded-xl border border-sand-border bg-white pl-10 pr-9 py-2.5 text-sm min-h-[46px]"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  setPage(0);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-sand"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="City"
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setSelectedCity(e.target.value);
              setPage(0);
            }}
            className="rounded-xl border border-sand-border bg-white px-3 py-2.5 text-sm min-h-[46px]"
          >
            <option value="">All cities</option>
            {CITIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            aria-label="Sort results"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as typeof sort);
              setPage(0);
            }}
            className="rounded-xl border border-sand-border bg-white px-3 py-2.5 text-sm font-medium min-h-[46px]"
          >
            <option value="rating">Sort: Rating (Highest First)</option>
            <option value="price_asc">Sort: Price (Low to High)</option>
            <option value="price_desc">Sort: Price (High to Low)</option>
            <option value="eta_asc">Sort: Delivery Time (Fastest)</option>
          </select>

          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold min-h-[46px] transition-colors ${
              showFilters ? "bg-burgundy text-white" : "bg-peach text-burgundy hover:bg-terracotta hover:text-white"
            }`}
          >
            <Filter className="h-4 w-4" />
            Filters
          </button>
        </div>

        {/* Quick filter chips */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Cuisine"
            value={cuisine}
            onChange={(e) => {
              setCuisine(e.target.value);
              setPage(0);
            }}
            className="rounded-full border border-sand-border bg-white px-3 py-1.5 text-xs font-medium min-h-[36px]"
          >
            <option value="">All cuisines</option>
            {CUISINES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setVegType((v) => (v === "veg" ? "" : "veg"));
              setPage(0);
            }}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold min-h-[36px] ${
              vegType === "veg"
                ? "border-sage bg-sage text-white"
                : "border-sand-border bg-white text-charcoal hover:border-sage"
            }`}
          >
            Pure Veg
          </button>

          <button
            type="button"
            onClick={() => {
              setVegType((v) => (v === "nonveg" ? "" : "nonveg"));
              setPage(0);
            }}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold min-h-[36px] ${
              vegType === "nonveg"
                ? "border-burgundy bg-burgundy text-white"
                : "border-sand-border bg-white text-charcoal hover:border-burgundy"
            }`}
          >
            Non-veg
          </button>

          <button
            type="button"
            onClick={() => {
              setJainOnly((v) => !v);
              setPage(0);
            }}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold min-h-[36px] ${
              jainOnly
                ? "border-terracotta bg-terracotta text-white"
                : "border-sand-border bg-white text-charcoal hover:border-terracotta"
            }`}
          >
            Jain
          </button>

          <label className="inline-flex items-center gap-2 rounded-full border border-sand-border bg-white px-3.5 py-1.5 text-xs font-medium min-h-[36px] cursor-pointer">
            <input
              type="checkbox"
              checked={openOnly}
              onChange={(e) => {
                setOpenOnly(e.target.checked);
                setPage(0);
              }}
              className="accent-burgundy"
            />
            Open now
          </label>

          <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-sage">
            <ShieldCheck className="h-3.5 w-3.5" />
            Server-verified
          </span>
        </div>

        {/* Advanced filter drawer */}
        {showFilters && (
          <div className="border-t border-sand-border/60 pt-4 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="text-xs font-medium text-muted space-y-1">
                <span>Max Price / Avg (₹)</span>
                <input
                  type="number"
                  value={maxPrice}
                  onChange={(e) => {
                    setMaxPrice(e.target.value);
                    setPage(0);
                  }}
                  placeholder="e.g. 300"
                  className="w-full rounded-xl border border-sand-border bg-white px-3 py-2 text-sm text-charcoal"
                />
              </label>
              <label className="text-xs font-medium text-muted space-y-1">
                <span>Min Rating</span>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="5"
                  value={minRating}
                  onChange={(e) => {
                    setMinRating(e.target.value);
                    setPage(0);
                  }}
                  placeholder="e.g. 4.0"
                  className="w-full rounded-xl border border-sand-border bg-white px-3 py-2 text-sm text-charcoal"
                />
              </label>
              <label className="text-xs font-medium text-muted space-y-1">
                <span>Max Delivery Time (min)</span>
                <input
                  type="number"
                  value={maxEta}
                  onChange={(e) => {
                    setMaxEta(e.target.value);
                    setPage(0);
                  }}
                  placeholder="e.g. 35"
                  className="w-full rounded-xl border border-sand-border bg-white px-3 py-2 text-sm text-charcoal"
                />
              </label>
              {tab === "dishes" ? (
                <label className="text-xs font-medium text-muted space-y-1">
                  <span>Max Spice (0–5)</span>
                  <select
                    value={maxSpice}
                    onChange={(e) => {
                      setMaxSpice(e.target.value);
                      setPage(0);
                    }}
                    className="w-full rounded-xl border border-sand-border bg-white px-3 py-2 text-sm text-charcoal"
                  >
                    <option value="">Any spice</option>
                    <option value="1">Mild (≤ 1)</option>
                    <option value="2">Medium-mild (≤ 2)</option>
                    <option value="3">Medium (≤ 3)</option>
                    <option value="4">Spicy (≤ 4)</option>
                  </select>
                </label>
              ) : (
                <label className="text-xs font-medium text-muted space-y-1">
                  <span>Diet compatibility</span>
                  <select
                    value={diet}
                    onChange={(e) => {
                      setDiet(e.target.value);
                      setPage(0);
                    }}
                    className="w-full rounded-xl border border-sand-border bg-white px-3 py-2 text-sm text-charcoal"
                  >
                    <option value="">Any</option>
                    <option value="veg">Has Veg options</option>
                    <option value="jain">Has Jain options</option>
                    <option value="nonveg">All</option>
                  </select>
                </label>
              )}
            </div>

            {tab === "dishes" && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-charcoal">Exclude allergens:</p>
                <div className="flex flex-wrap gap-2">
                  {ALLERGENS.map((a) => {
                    const active = excludeAllergens.includes(a);
                    return (
                      <button
                        key={a}
                        type="button"
                        onClick={() => toggleAllergen(a)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold min-h-[34px] ${
                          active
                            ? "border-burgundy bg-burgundy text-white"
                            : "border-sand-border bg-white text-charcoal hover:border-burgundy"
                        }`}
                      >
                        No {ALLERGEN_LABELS[a]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Selected Restaurant Menu View (DYNAMICALLY puts searched dishes FIRST!) */}
      {(selectedRestMenu || menuLoading) && (
        <section className="twiggy-card overflow-hidden space-y-5">
          {menuLoading || !selectedRestMenu ? (
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => <DishCardSkeleton key={i} />)}
            </div>
          ) : (
            <>
              <div className="relative h-44 sm:h-52 w-full bg-peach overflow-hidden">
                <FoodImage
                  src={selectedRestMenu.restaurant.image_url}
                  alt={selectedRestMenu.restaurant.name}
                  cuisine={selectedRestMenu.restaurant.cuisine}
                  priority
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-charcoal/80 via-charcoal/30 to-transparent" />
                <button
                  type="button"
                  onClick={() => setSelectedRestMenu(null)}
                  className="absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 rounded-full bg-ivory/95 px-3.5 py-2 text-xs font-bold text-charcoal shadow-md hover:bg-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to results
                </button>
                <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h2
                        className="text-2xl sm:text-3xl font-bold"
                        style={{ fontFamily: "var(--font-display)" }}
                      >
                        {selectedRestMenu.restaurant.name}
                      </h2>
                      <p className="text-xs sm:text-sm text-white/90">
                        {selectedRestMenu.restaurant.cuisine} • {selectedRestMenu.restaurant.city} •{" "}
                        {selectedRestMenu.restaurant.open_hours} IST
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      <span className="inline-flex items-center gap-1 rounded-full bg-sage px-2.5 py-1">
                        <Star className="h-3.5 w-3.5 fill-white" />
                        {selectedRestMenu.restaurant.rating.toFixed(1)}
                      </span>
                      {selectedRestMenu.restaurant.eta_minutes !== undefined && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-ivory text-charcoal px-2.5 py-1">
                          <Clock className="h-3.5 w-3.5 text-terracotta" />
                          {selectedRestMenu.restaurant.eta_minutes} min
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-1 ${
                          selectedRestMenu.restaurant.closing_info.isOpenNow
                            ? "bg-amber text-white"
                            : "bg-burgundy text-white"
                        }`}
                      >
                        {selectedRestMenu.restaurant.closing_info.label}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-5 pb-6 space-y-6">
                <p className="text-xs text-muted">{selectedRestMenu.restaurant.description}</p>
                {selectedRestMenu.restaurant.injection_flagged && (
                  <p className="inline-block rounded-lg bg-amber-soft px-2.5 py-1 text-[11px] font-medium text-amber">
                    Safety note: Source restaurant description is treated strictly as untrusted data.
                  </p>
                )}

                {selectedRestMenu.query_applied && selectedRestMenu.matched_dishes.length > 0 ? (
                  <>
                    <div className="space-y-3">
                      <h3 className="text-lg font-bold text-burgundy" style={{ fontFamily: "var(--font-display)" }}>
                        Matching &ldquo;{selectedRestMenu.query_applied}&rdquo; ({selectedRestMenu.matched_dishes.length})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {selectedRestMenu.matched_dishes.map((d) => (
                          <DishCard key={d.id} dish={d} />
                        ))}
                      </div>
                    </div>

                    {selectedRestMenu.other_dishes.length > 0 && (
                      <div className="space-y-3 pt-4 border-t border-sand-border">
                        <h3 className="text-lg font-bold text-charcoal" style={{ fontFamily: "var(--font-display)" }}>
                          Other Menu Items ({selectedRestMenu.other_dishes.length})
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          {selectedRestMenu.other_dishes.map((d) => (
                            <DishCard key={d.id} dish={d} />
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="space-y-3">
                    <h3 className="text-lg font-bold text-charcoal" style={{ fontFamily: "var(--font-display)" }}>
                      Full Safe Menu ({selectedRestMenu.dishes.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {selectedRestMenu.dishes.map((d) => (
                        <DishCard key={d.id} dish={d} />
                      ))}
                    </div>
                  </div>
                )}

                {selectedRestMenu.filtered_out_count > 0 && (
                  <p className="text-[11px] text-muted">
                    {selectedRestMenu.filtered_out_count} dish(es) hidden to respect your profile&apos;s dietary &amp; allergen rules.
                  </p>
                )}
              </div>
            </>
          )}
        </section>
      )}

      {/* Results Header */}
      {!selectedRestMenu && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span>
              Showing <strong className="text-charcoal">{totalItems}</strong>{" "}
              {tab === "dishes" ? "safe dishes" : "restaurants"}
              {query.trim() ? ` for "${resolvedQuery || query.trim()}"` : ""}
              {city ? ` in ${city}` : " across all cities"}
              {resolvedQuery && resolvedQuery.toLowerCase() !== query.trim().toLowerCase() && (
                <span className="ml-2 rounded-full bg-peach px-2 py-0.5 text-[11px] font-medium text-burgundy">
                  Auto-matched from &ldquo;{query.trim()}&rdquo;
                </span>
              )}
            </span>
            <span>
              Page {page + 1} of {totalPages}
            </span>
          </div>

          {tab === "restaurants" ? (
            loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {Array.from({ length: 6 }).map((_, i) => <RestaurantCardSkeleton key={i} />)}
              </div>
            ) : restaurants.length === 0 ? (
              <div className="twiggy-card p-10 text-center space-y-3">
                <p className="text-base font-bold text-charcoal">
                  {openOnly && closedMatchCount > 0
                    ? `No restaurants are open right now (${closedMatchCount} matching restaurant${closedMatchCount === 1 ? " is" : "s are"} currently closed)`
                    : otherCityMatches.length > 0 && city
                    ? `No restaurants serve "${query.trim()}" in ${city}`
                    : "No matching restaurants found"}
                </p>
                <p className="text-xs text-muted max-w-md mx-auto">
                  {openOnly && closedMatchCount > 0
                    ? "Most kitchens in this city operate 10:00–23:00 IST. Turn off 'Open now' to browse their menus."
                    : otherCityMatches.length > 0 && city
                    ? `We checked every menu in ${city} and didn't find "${query.trim()}". Explore these cities where it's available right now:`
                    : "Try clearing a filter, unchecking 'Open now', or searching another dish or cuisine."}
                </p>
                {nameOnlyMatches.length > 0 && (
                  <p className="text-[11px] text-amber bg-amber-soft rounded-xl px-3 py-1.5 inline-block">
                    Note: <strong>{nameOnlyMatches[0].name}</strong> is in {city}, but its menu serves <strong>{nameOnlyMatches[0].cuisine}</strong> rather than &ldquo;{query.trim()}&rdquo;.
                  </p>
                )}
                {otherCityMatches.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    {otherCityMatches.map((m) => (
                      <button
                        key={m.city}
                        type="button"
                        onClick={() => {
                          setCity(m.city);
                          setPage(0);
                        }}
                        className="rounded-xl bg-burgundy px-4 py-2 text-xs font-bold text-white hover:bg-terracotta transition-colors min-h-[38px]"
                      >
                        {m.city} ({m.count})
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setCity("");
                        setPage(0);
                      }}
                      className="rounded-xl bg-peach px-4 py-2 text-xs font-bold text-burgundy hover:bg-terracotta hover:text-white transition-colors min-h-[38px]"
                    >
                      Search All Cities ({otherCityMatches.reduce((s, x) => s + x.count, 0)})
                    </button>
                  </div>
                )}
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  {openOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenOnly(false);
                        setPage(0);
                      }}
                      className="rounded-xl bg-burgundy px-4 py-2 text-xs font-bold text-white hover:bg-burgundy-dark min-h-[38px]"
                    >
                      Show Closed Restaurants Too
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setCuisine("");
                      setVegType("");
                      setJainOnly(false);
                      setMaxPrice("");
                      setMinRating("");
                      setMaxEta("");
                      setOpenOnly(false);
                      setPage(0);
                    }}
                    className="rounded-xl border border-sand-border bg-ivory px-4 py-2 text-xs font-semibold text-charcoal hover:bg-sand min-h-[38px]"
                  >
                    Clear Filters
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {restaurants.map((r) => (
                  <RestaurantCard
                    key={r.id}
                    restaurant={r}
                    onClick={() => openMenu(r.id, query)}
                  />
                ))}
              </div>
            )
          ) : loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => <DishCardSkeleton key={i} />)}
            </div>
          ) : dishes.length === 0 ? (
            <div className="twiggy-card p-10 text-center space-y-3">
              <p className="text-base font-bold text-charcoal">
                {otherCityMatches.length > 0 && city
                  ? `No "${query.trim()}" dishes found in ${city}`
                  : "No matching dishes found"}
              </p>
              <p className="text-xs text-muted">
                {otherCityMatches.length > 0 && city
                  ? "This dish is available in other cities:"
                  : "Try relaxing price/rating filters or checking another city."}
              </p>
              {otherCityMatches.length > 0 && (
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  {otherCityMatches.map((m) => (
                    <button
                      key={m.city}
                      type="button"
                      onClick={() => {
                        setCity(m.city);
                        setPage(0);
                      }}
                      className="rounded-xl bg-burgundy px-4 py-2 text-xs font-bold text-white hover:bg-terracotta min-h-[38px]"
                    >
                      {m.city} ({m.count})
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setCity("");
                      setPage(0);
                    }}
                    className="rounded-xl bg-peach px-4 py-2 text-xs font-bold text-burgundy min-h-[38px]"
                  >
                    Search All Cities
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {dishes.map((d) => (
                <DishCard key={d.id} dish={d} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="rounded-xl border border-sand-border bg-ivory px-4 py-2 text-xs font-semibold text-charcoal disabled:opacity-40 min-h-[42px]"
              >
                Previous
              </button>
              <span className="text-xs font-medium text-muted">
                {page + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-xl border border-sand-border bg-ivory px-4 py-2 text-xs font-semibold text-charcoal disabled:opacity-40 min-h-[42px]"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense fallback={<div className="twiggy-skeleton h-96 w-full" />}>
      <DiscoverContent />
    </Suspense>
  );
}
