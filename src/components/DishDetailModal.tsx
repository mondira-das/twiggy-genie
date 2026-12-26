"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Info,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import type { DishDTO, RestaurantDTO } from "@/lib/services/catalog.service";
import type { ReviewDTO } from "@/lib/services/reviews.service";
import type { DataStatus } from "@/lib/nutrition";
import { ALLERGEN_LABELS, type Allergen } from "@/lib/constants";
import { useApp } from "./AppProvider";
import { VegIndicator } from "./DishVisual";
import { FoodImage } from "./FoodImage";
import { TwiggyLoader } from "./TwiggyLoader";

function StatusBadge({ status }: { status: DataStatus }) {
  if (status === "VERIFIED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sage-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-sage">
        <ShieldCheck className="h-3 w-3" /> Verified
      </span>
    );
  }
  if (status === "ESTIMATED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber">
        <Info className="h-3 w-3" /> Estimated
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted">
      Unavailable
    </span>
  );
}

export function DishDetailModal() {
  const { selectedDishId, closeDishExplorer, addToCartClient, notify } = useApp();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [dish, setDish] = useState<DishDTO | null>(null);
  const [restaurant, setRestaurant] = useState<RestaurantDTO | null>(null);
  const [reviews, setReviews] = useState<ReviewDTO[]>([]);
  const [replacePrompt, setReplacePrompt] = useState<string | null>(null);
  const [showIngredients, setShowIngredients] = useState(false);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!selectedDishId) return;
    let active = true;
    setLoading(true);
    setDish(null);
    setReplacePrompt(null);
    setShowIngredients(false);

    fetch(`/api/dishes/${selectedDishId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Could not load dish"))))
      .then((data: { dish: DishDTO; restaurant: RestaurantDTO; reviews: ReviewDTO[] }) => {
        if (!active) return;
        setDish(data.dish);
        setRestaurant(data.restaurant);
        setReviews(data.reviews || []);
      })
      .catch(() => {
        if (active) notify("Could not load dish details.", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedDishId, notify]);

  useEffect(() => {
    if (!selectedDishId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDishExplorer();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedDishId, closeDishExplorer]);

  if (!selectedDishId) return null;

  const handleAdd = async (replace = false) => {
    if (!dish) return;
    setAdding(true);
    const res = await addToCartClient(dish.id, 1, replace);
    setAdding(false);
    if (!res.ok && res.code === "DIFFERENT_RESTAURANT") {
      setReplacePrompt(res.error || "Replace items from another restaurant?");
    } else if (res.ok) {
      setReplacePrompt(null);
      closeDishExplorer();
    }
  };

  const nutr = dish?.details?.nutrition;
  const isClosed = restaurant?.is_open === false || restaurant?.closing_info?.isOpenNow === false;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal/45 p-0 sm:items-center sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={dish ? `${dish.name} details` : "Dish details"}
      onClick={closeDishExplorer}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-ivory shadow-2xl twiggy-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={closeDishExplorer}
          aria-label="Close dish explorer"
          className="absolute top-3.5 right-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-ivory/95 text-charcoal shadow-md hover:bg-sand"
        >
          <X className="h-4 w-4" />
        </button>

        {loading || !dish ? (
          <TwiggyLoader message="Opening dish details & nutrition..." />
        ) : (
          <div>
            {/* Compact hero dish photo */}
            <div className="relative h-52 w-full overflow-hidden bg-peach">
              <FoodImage
                src={dish.image_url}
                alt={dish.name}
                cuisine={restaurant?.cuisine || dish.restaurant_cuisine}
                priority
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-2.5 left-3 rounded-full bg-charcoal/65 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
                Representative dish photo
              </span>
            </div>

            <div className="p-5 space-y-4">
              {/* Title + Meta */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <VegIndicator vegType={dish.veg_type} jain={dish.jain_friendly} />
                  <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-[11px] font-semibold text-charcoal">
                    <Star className="h-3 w-3 fill-terracotta text-terracotta" />
                    {dish.rating.toFixed(1)}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-[11px] font-medium text-charcoal">
                    <Clock className="h-3 w-3 text-muted" />
                    {dish.eta_minutes ? `~${dish.eta_minutes} min` : `${dish.prep_minutes}m`}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-peach px-2 py-0.5 text-[11px] font-medium text-terracotta">
                    <Flame className="h-3 w-3" />
                    Spice {dish.spice_level}/5
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2
                      className="text-xl font-bold text-charcoal leading-tight"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {dish.name}
                    </h2>
                    <p className="text-xs text-muted">
                      {restaurant?.name || dish.restaurant_name} • {restaurant?.city || dish.restaurant_city}
                      {restaurant?.closing_info && (
                        <span
                          className={`ml-1.5 font-semibold ${
                            restaurant.closing_info.isOpenNow ? "text-sage" : "text-burgundy"
                          }`}
                        >
                          • {restaurant.closing_info.label}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xl font-bold text-burgundy">₹{dish.price}</div>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-charcoal/80">
                  {dish.details?.description}
                </p>
              </div>

              {/* Compact 5-Card Nutrition Row */}
              {nutr && (
                <div className="rounded-2xl bg-peach/65 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-charcoal">
                      Nutrition{nutr.servingLabel ? ` (${nutr.servingLabel})` : ""}
                    </span>
                    <StatusBadge status={nutr.status} />
                  </div>

                  {nutr.status === "UNAVAILABLE" ? (
                    <p className="text-xs text-muted">
                      Nutrition data is unavailable for this dish.
                    </p>
                  ) : (
                    <>
                      <div className="grid grid-cols-5 gap-1.5 text-center">
                        {[
                          { label: "Calories", value: `${nutr.calories}` , unit: "kcal" },
                          { label: "Protein", value: `${nutr.proteinG}g`, unit: "" },
                          { label: "Carbs", value: `${nutr.carbsG}g`, unit: "" },
                          { label: "Fat", value: `${nutr.fatG}g`, unit: "" },
                          { label: "Fibre", value: `${nutr.fibreG}g`, unit: "" },
                        ].map((n) => (
                          <div
                            key={n.label}
                            className="rounded-xl bg-ivory px-1.5 py-2 shadow-sm"
                          >
                            <div className="text-xs sm:text-sm font-bold text-charcoal leading-none">
                              {n.value}
                            </div>
                            <div className="mt-1 text-[10px] text-muted">{n.label}</div>
                          </div>
                        ))}
                      </div>
                      <p className="text-[10px] text-muted leading-snug">
                        {nutr.source} Confidence: <strong>{nutr.confidence}</strong>.
                      </p>
                    </>
                  )}
                </div>
              )}

              {/* Compact Allergens, Ingredients & Dietary Section */}
              <div className="rounded-2xl bg-white border border-sand-border/80 overflow-hidden">
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-sand-border/60">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-charcoal">
                    <AlertTriangle className="h-3.5 w-3.5 text-terracotta" />
                    Allergens:
                    {dish.allergens.length > 0 ? (
                      <span className="text-burgundy font-bold">
                        {dish.allergens
                          .map((a) => ALLERGEN_LABELS[a as Allergen] || a)
                          .join(", ")}
                      </span>
                    ) : (
                      <span className="text-sage font-medium">None listed</span>
                    )}
                  </div>
                  <StatusBadge status="VERIFIED" />
                </div>

                <button
                  type="button"
                  onClick={() => setShowIngredients((v) => !v)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-charcoal hover:bg-cream transition-colors"
                >
                  <span>Ingredients, cooking method &amp; dietary notes</span>
                  {showIngredients ? (
                    <ChevronUp className="h-4 w-4 text-muted" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted" />
                  )}
                </button>

                {showIngredients && dish.details && (
                  <div className="px-3.5 pb-3.5 space-y-2.5 border-t border-sand-border/50 pt-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted">
                        <strong className="text-charcoal">Method:</strong>{" "}
                        {dish.details.cookingMethod || "Unavailable"}
                      </span>
                      <StatusBadge status={dish.details.ingredientsStatus} />
                    </div>
                    {dish.details.ingredients.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {dish.details.ingredients.map((ing) => (
                          <span
                            key={ing.name}
                            className="rounded-lg bg-cream px-2.5 py-1 text-[11px] text-charcoal"
                          >
                            {ing.name} <span className="text-muted">({ing.quantity})</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Reviews preview */}
              {reviews.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-bold text-charcoal">
                    Recent Reviews ({reviews.length})
                  </h3>
                  {reviews.slice(0, 2).map((rv) => (
                    <div key={rv.id} className="rounded-xl bg-cream px-3 py-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-charcoal">{rv.title}</span>
                        <span className="text-terracotta font-bold">★ {rv.rating}</span>
                      </div>
                      <p className="mt-0.5 text-muted line-clamp-2">{rv.body}</p>
                    </div>
                  ))}
                </div>
              )}

              {replacePrompt && (
                <div className="rounded-2xl bg-peach p-3.5 text-xs text-charcoal space-y-2">
                  <p className="font-medium">{replacePrompt}</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleAdd(true)}
                      className="rounded-xl bg-terracotta px-3.5 py-2 font-semibold text-white min-h-[38px]"
                    >
                      Replace Cart &amp; Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplacePrompt(null)}
                      className="rounded-xl bg-white px-3.5 py-2 font-semibold text-charcoal min-h-[38px]"
                    >
                      Keep Current
                    </button>
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const id = dish.id;
                    closeDishExplorer();
                    router.push(`/genie?dish=${encodeURIComponent(id)}`);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-blush px-4 py-3 text-xs sm:text-sm font-semibold text-burgundy hover:bg-burgundy hover:text-white transition-colors min-h-[46px]"
                >
                  <Sparkles className="h-4 w-4" />
                  Ask Twiggy about this
                </button>
                <button
                  type="button"
                  disabled={adding || isClosed}
                  onClick={() => handleAdd(false)}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-burgundy px-4 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-burgundy-dark disabled:opacity-50 transition-colors min-h-[46px]"
                >
                  <ShoppingBag className="h-4 w-4" />
                  {isClosed
                    ? "Restaurant Closed"
                    : adding
                    ? "Adding..."
                    : `Add • ₹${dish.price}`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
