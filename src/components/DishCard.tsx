"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Clock, Flame, Minus, Plus, Star, Store } from "lucide-react";
import type { DishDTO } from "@/lib/services/catalog.service";
import { useApp } from "./AppProvider";
import { VegIndicator } from "./DishVisual";
import { FoodImage } from "./FoodImage";

export const DishCard = React.memo(function DishCard({ dish }: { dish: DishDTO }) {
  const { cart, openDishExplorer, addToCartClient, updateCartQty } = useApp();
  const [busy, setBusy] = useState(false);

  const existingItem = cart?.items.find((i) => i.dish_id === dish.id);
  const qty = existingItem?.quantity ?? 0;
  const isClosed =
    dish.restaurant_is_open === false ||
    dish.restaurant_closing_info?.isOpenNow === false;

  const handleAdd = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setBusy(true);
    const res = await addToCartClient(dish.id, 1, false);
    setBusy(false);
    if (!res.ok && res.code === "DIFFERENT_RESTAURANT") {
      openDishExplorer(dish.id);
    }
  };

  const handleStep = async (e: React.MouseEvent, nextQty: number) => {
    e.stopPropagation();
    setBusy(true);
    await updateCartQty(dish.id, nextQty);
    setBusy(false);
  };

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => openDishExplorer(dish.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openDishExplorer(dish.id);
        }
      }}
      className="group twiggy-card twiggy-card-hover overflow-hidden flex flex-col text-left cursor-pointer focus-visible:outline-2"
    >
      {/* Crisp real food photograph */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-peach">
        <FoodImage
          src={dish.image_url}
          alt={dish.name}
          cuisine={dish.restaurant_cuisine}
          className="h-full w-full object-cover twiggy-img-zoom"
        />

        {/* Subtle bottom-top rating & match badges */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          {dish.matches_query && (
            <span className="rounded-full bg-burgundy px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
              Match
            </span>
          )}
          {isClosed && (
            <span className="rounded-full bg-charcoal/85 px-2.5 py-0.5 text-[10px] font-semibold text-white">
              Closed
            </span>
          )}
        </div>

        <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-ivory/95 px-2 py-0.5 text-xs font-bold text-charcoal shadow-sm backdrop-blur-sm">
          <Star className="h-3 w-3 fill-terracotta text-terracotta" />
          {dish.rating.toFixed(1)}
        </span>
      </div>

      {/* Card body */}
      <div className="flex flex-1 flex-col p-3.5 gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <VegIndicator vegType={dish.veg_type} jain={dish.jain_friendly} />
          <span
            title={`Spice level ${dish.spice_level} of 5`}
            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-terracotta"
          >
            <Flame className="h-3 w-3" />
            {dish.spice_level}/5
          </span>
        </div>

        <h3 className="font-bold text-[15px] text-charcoal leading-snug line-clamp-1">
          {dish.name}
        </h3>

        <Link
          href={`/discover?tab=restaurants&restaurant=${encodeURIComponent(dish.restaurant_id)}`}
          onClick={(e) => e.stopPropagation()}
          title={`View ${dish.restaurant_name || dish.restaurant_id}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy hover:text-terracotta hover:underline line-clamp-1 w-fit"
        >
          <Store className="h-3 w-3 shrink-0" />
          <span className="truncate">{dish.restaurant_name || dish.restaurant_id}</span>
        </Link>

        <div className="flex items-center gap-2 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {dish.eta_minutes ? `${dish.eta_minutes} min` : `${dish.prep_minutes}m prep`}
          </span>
          {dish.restaurant_closing_info?.isOpenNow &&
            dish.restaurant_closing_info.minutesRemaining !== null &&
            dish.restaurant_closing_info.minutesRemaining <= 60 && (
              <span className="font-semibold text-amber">
                • {dish.restaurant_closing_info.label}
              </span>
            )}
        </div>

        <div className="mt-auto pt-2.5 flex items-center justify-between gap-2">
          <span className="text-base font-bold text-burgundy">₹{dish.price}</span>

          {qty > 0 ? (
            <div
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 rounded-xl bg-burgundy px-1 py-0.5 text-white shadow-sm"
            >
              <button
                type="button"
                disabled={busy}
                aria-label={`Remove one ${dish.name}`}
                onClick={(e) => handleStep(e, qty - 1)}
                className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/15"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[18px] text-center text-xs font-bold">{qty}</span>
              <button
                type="button"
                disabled={busy}
                aria-label={`Add one more ${dish.name}`}
                onClick={(e) => handleStep(e, qty + 1)}
                className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/15"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              disabled={busy || isClosed}
              aria-label={`Add ${dish.name} to cart`}
              className="inline-flex items-center gap-1 rounded-xl border border-burgundy/20 bg-burgundy-soft px-3.5 py-2 text-xs font-bold text-burgundy hover:bg-burgundy hover:text-white disabled:opacity-45 transition-colors min-h-[36px]"
            >
              <Plus className="h-3.5 w-3.5" />
              {isClosed ? "Closed" : busy ? "..." : "Add"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
});
