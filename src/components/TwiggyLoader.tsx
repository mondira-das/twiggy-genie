"use client";

import React, { useEffect, useState } from "react";
import { UtensilsCrossed } from "lucide-react";
import { LOADING_MESSAGES } from "@/lib/constants";

export function TwiggyLoader({
  message,
  compact = false,
}: {
  message?: string;
  compact?: boolean;
}) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (message) return;
    const t = setInterval(() => {
      setIdx((i) => (i + 1) % LOADING_MESSAGES.length);
    }, 2400);
    return () => clearInterval(t);
  }, [message]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center text-center ${
        compact ? "py-8 px-4" : "py-16 px-6"
      }`}
    >
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-terracotta-soft text-terracotta shadow-sm animate-pulse">
        <UtensilsCrossed className="h-7 w-7" aria-hidden="true" />
      </div>
      <p className="text-base font-medium text-charcoal max-w-sm">
        {message || LOADING_MESSAGES[idx]}
      </p>
      <p className="mt-1 text-xs text-muted">Just a moment while we prepare this freshly.</p>
    </div>
  );
}

export function DishCardSkeleton() {
  return (
    <div className="twiggy-card overflow-hidden p-3.5" aria-hidden="true">
      <div className="twiggy-skeleton h-32 w-full rounded-xl" />
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="twiggy-skeleton h-4 w-2/3" />
        <div className="twiggy-skeleton h-4 w-12" />
      </div>
      <div className="mt-2 twiggy-skeleton h-3 w-1/2" />
      <div className="mt-4 flex items-center justify-between">
        <div className="twiggy-skeleton h-5 w-16" />
        <div className="twiggy-skeleton h-9 w-20 rounded-xl" />
      </div>
    </div>
  );
}

export function RestaurantCardSkeleton() {
  return (
    <div className="twiggy-card p-4" aria-hidden="true">
      <div className="flex items-start gap-3">
        <div className="twiggy-skeleton h-14 w-14 shrink-0 rounded-xl" />
        <div className="flex-1 space-y-2">
          <div className="twiggy-skeleton h-4 w-3/4" />
          <div className="twiggy-skeleton h-3 w-1/2" />
          <div className="twiggy-skeleton h-3 w-2/3" />
        </div>
      </div>
    </div>
  );
}

export function OrderSkeleton() {
  return (
    <div className="twiggy-card p-5 space-y-4" aria-hidden="true">
      <div className="flex items-center justify-between">
        <div className="twiggy-skeleton h-5 w-40" />
        <div className="twiggy-skeleton h-6 w-24 rounded-full" />
      </div>
      <div className="twiggy-skeleton h-3 w-full" />
      <div className="twiggy-skeleton h-20 w-full rounded-xl" />
    </div>
  );
}
