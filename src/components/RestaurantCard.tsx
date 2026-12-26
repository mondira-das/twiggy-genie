"use client";

import React from "react";
import { Clock, MapPin, Star, Tag } from "lucide-react";
import type { RestaurantDTO } from "@/lib/services/catalog.service";
import { FoodImage } from "./FoodImage";

export const RestaurantCard = React.memo(function RestaurantCard({
  restaurant,
  onClick,
}: {
  restaurant: RestaurantDTO;
  onClick?: () => void;
}) {
  const closing = restaurant.closing_info;
  const isOpen = closing.isOpenNow;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group twiggy-card twiggy-card-hover overflow-hidden flex flex-col text-left w-full"
    >
      {/* Restaurant Photograph */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-peach">
        <FoodImage
          src={restaurant.image_url}
          alt={`${restaurant.name} — ${restaurant.cuisine}`}
          cuisine={restaurant.cuisine}
          className={`h-full w-full object-cover twiggy-img-zoom ${
            isOpen ? "" : "grayscale-[45%] opacity-80"
          }`}
        />

        {/* Top-left offer badge ONLY when genuinely available */}
        {restaurant.offer_label && isOpen && (
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-burgundy px-2.5 py-1 text-[10px] font-bold text-white shadow-sm max-w-[82%] truncate">
            <Tag className="h-3 w-3 shrink-0" />
            <span className="truncate">{restaurant.offer_label}</span>
          </span>
        )}

        {/* Top-right pure veg pill */}
        {restaurant.is_pure_veg && (
          <span className="absolute top-2.5 right-2.5 rounded-full bg-sage px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
            Pure Veg
          </span>
        )}

        {/* Bottom rating & ETA */}
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-charcoal/70 via-charcoal/25 to-transparent px-3 pb-2.5 pt-8">
          <span className="inline-flex items-center gap-1 rounded-full bg-ivory/95 px-2.5 py-0.5 text-xs font-bold text-charcoal shadow-sm">
            <Star className="h-3 w-3 fill-sage text-sage" />
            {restaurant.rating.toFixed(1)}
          </span>
          {restaurant.eta_minutes !== undefined && (
            <span className="inline-flex items-center gap-1 rounded-full bg-ivory/95 px-2.5 py-0.5 text-[11px] font-semibold text-charcoal shadow-sm">
              <Clock className="h-3 w-3 text-terracotta" />
              {restaurant.eta_minutes} min
            </span>
          )}
        </div>
      </div>

      {/* Details */}
      <div className="flex flex-1 flex-col p-4 gap-1.5 w-full">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-base text-charcoal leading-snug line-clamp-1">
            {restaurant.name}
          </h3>
          {restaurant.avg_price && (
            <span className="shrink-0 text-xs font-medium text-muted">
              ₹{restaurant.avg_price} avg
            </span>
          )}
        </div>

        <p className="text-xs text-muted line-clamp-1">
          {restaurant.cuisine}
          {restaurant.city ? ` • ${restaurant.city}` : ""}
          {restaurant.distance_km !== undefined && (
            <span className="inline-flex items-center gap-0.5 ml-1.5">
              <MapPin className="h-3 w-3 inline" />
              {restaurant.distance_km} km
            </span>
          )}
        </p>

        {/* Veg / Non-veg & Jain tags */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {restaurant.has_veg && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sage-soft px-2 py-0.5 text-[10px] font-semibold text-sage">
              <span className="h-1.5 w-1.5 rounded-full bg-sage" /> Veg
            </span>
          )}
          {restaurant.has_nonveg && (
            <span className="inline-flex items-center gap-1 rounded-full bg-blush px-2 py-0.5 text-[10px] font-semibold text-burgundy">
              <span className="h-1.5 w-1.5 rounded-full bg-burgundy" /> Non-veg
            </span>
          )}
          {restaurant.has_jain && (
            <span className="rounded-full bg-peach px-2 py-0.5 text-[10px] font-semibold text-terracotta">
              Jain options
            </span>
          )}
        </div>

        {/* Matched dishes preview when search query is active */}
        {restaurant.matched_dish_names && restaurant.matched_dish_names.length > 0 && (
          <p className="text-[11px] font-medium text-burgundy line-clamp-1 pt-0.5">
            Serves: {restaurant.matched_dish_names.slice(0, 2).join(", ")}
          </p>
        )}

        {/* Closing countdown footer */}
        <div className="mt-auto pt-2 flex items-center justify-between text-[11px] border-t border-sand-border/60">
          <span
            className={`font-semibold ${
              !isOpen
                ? "text-burgundy"
                : closing.minutesRemaining !== null && closing.minutesRemaining <= 60
                ? "text-amber"
                : "text-sage"
            }`}
          >
            {closing.label}
          </span>
          <span className="text-muted">{restaurant.open_hours} IST</span>
        </div>
      </div>
    </button>
  );
});
