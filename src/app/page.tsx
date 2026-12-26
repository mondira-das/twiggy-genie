"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CloudSun,
  Coins,
  Gift,
  MapPin,
  RotateCcw,
  Search,
  Sparkles,
  Tag,
} from "lucide-react";
import { CUISINES } from "@/lib/constants";
import { getCuisineImageUrl, HERO_IMAGE_URL } from "@/lib/images";
import type { DishDTO, RestaurantDTO } from "@/lib/services/catalog.service";
import type { OrderDTO } from "@/lib/services/orders.service";
import type { WeatherSnapshot } from "@/lib/services/weather.service";
import type { RewardTier } from "@/lib/services/rewards.service";
import { useApp } from "@/components/AppProvider";
import { DishCard } from "@/components/DishCard";
import { RestaurantCard } from "@/components/RestaurantCard";
import { FoodImage } from "@/components/FoodImage";
import { TwiggyBuddyMascot } from "@/components/TwiggyBuddyMascot";
import {
  DishCardSkeleton,
  RestaurantCardSkeleton,
} from "@/components/TwiggyLoader";

interface HomePayload {
  popular_dishes: DishDTO[];
  recommended_restaurants: RestaurantDTO[];
  recent_orders: OrderDTO[];
  coins: { available: number; totalEarned: number; totalRedeemed: number };
  reward_tiers: RewardTier[];
  play_preview: {
    is_wednesday: boolean;
    demo_override: boolean;
    next_wednesday_iso: string;
    ms_until_next_wednesday: number;
    games_count: number;
  };
  weather: WeatherSnapshot;
}

export default function HomePage() {
  const { user, refreshCart, notify } = useApp();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [data, setData] = useState<HomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reorderingId, setReorderingId] = useState<string | null>(null);

  const loadHome = () => {
    setLoading(true);
    setError(null);
    fetch("/api/home", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Could not load home feed"))))
      .then((json: HomePayload) => setData(json))
      .catch(() => setError("We had trouble loading today's picks. Please try again."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadHome();
  }, [user?.city, user?.diet]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    router.push(q ? `/discover?tab=restaurants&q=${encodeURIComponent(q)}` : "/discover?tab=restaurants");
  };

  const handleReorder = async (orderId: string) => {
    setReorderingId(orderId);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reorder", order_id: orderId }),
      });
      if (res.ok) {
        await refreshCart();
        notify("Added items back to your cart!", "success");
        router.push("/genie");
      } else {
        const d = (await res.json()) as { error?: string };
        notify(d.error || "Could not reorder this meal.", "error");
      }
    } finally {
      setReorderingId(null);
    }
  };

  const firstName = user?.name?.split(" ")[0] || "friend";
  const daysLeft = data
    ? Math.max(1, Math.ceil(data.play_preview.ms_until_next_wednesday / 86400000))
    : null;

  return (
    <div className="space-y-8 twiggy-fade-in">
      {/* Editorial Hero with Real Food Photography */}
      <section className="relative overflow-hidden rounded-[1.75rem] bg-burgundy text-white shadow-xl">
        <div className="grid grid-cols-1 lg:grid-cols-[1.18fr_0.82fr]">
          <div className="relative z-10 p-6 sm:p-9 lg:p-10 flex flex-col justify-center space-y-4">
            <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-[#FDE8DB] backdrop-blur-sm">
              <MapPin className="h-3.5 w-3.5" />
              {user?.city || "Bengaluru"} • {user?.diet?.toUpperCase() || "VEG"}
              {user?.allergens?.length ? ` • avoiding ${user.allergens.join(", ")}` : ""}
            </div>

            <h1
              className="text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-tight leading-[1.12]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Hey {firstName}, hungry?
              <br />
              <span className="text-[#FDE4D3]">Let&apos;s find something delicious!</span>
            </h1>

            <p className="text-sm text-white/85 max-w-lg leading-relaxed">
              Good things are cooking. Search real menus and restaurants tailored automatically to your diet, spice preference, and allergies.
            </p>

            {/* Prominent Restaurant & Food Search Bar */}
            <form onSubmit={handleSearch} className="pt-1 flex flex-col sm:flex-row gap-2.5 max-w-xl">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search restaurants, biryani, dosa, paneer..."
                  aria-label="Search restaurants or food"
                  className="w-full rounded-2xl bg-ivory pl-10 pr-4 py-3 text-sm text-charcoal placeholder:text-muted/75 shadow-sm min-h-[50px]"
                />
              </div>
              <button
                type="submit"
                className="rounded-2xl bg-terracotta px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-terracotta-light transition-colors min-h-[50px] shrink-0"
              >
                Search Food
              </button>
            </form>

            {/* Quick popular search chips */}
            <div className="flex flex-wrap gap-1.5 pt-0.5 text-[11px]">
              {["Biryani", "Masala Dosa", "North Indian", "Jain"].map((term) => (
                <Link
                  key={term}
                  href={`/discover?tab=restaurants&q=${encodeURIComponent(term === "Jain" ? "" : term)}${term === "Jain" ? "&jainOnly=true" : ""}`}
                  className="rounded-full bg-white/12 px-3 py-1 font-medium text-white/90 hover:bg-white/25 transition-colors"
                >
                  {term}
                </Link>
              ))}
            </div>
          </div>

          <div className="relative hidden lg:block min-h-[340px] bg-peach">
            <FoodImage
              src={HERO_IMAGE_URL}
              alt="Warm spread of Indian comfort dishes"
              cuisine="North Indian"
              priority
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-burgundy via-burgundy/25 to-transparent" />
          </div>
        </div>
      </section>

      {/* Honest Live Weather Banner (only shown when real Open-Meteo data is available) */}
      {data?.weather.available && (
        <section className="twiggy-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-peach/65">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-ivory text-terracotta shadow-sm">
              <CloudSun className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-charcoal">
                {data.weather.city}: {data.weather.temperatureC}°C • {data.weather.condition}
              </p>
              <p className="text-xs text-muted">{data.weather.mealHint}</p>
              <p className="mt-0.5 text-[10px] text-muted/80">
                Source: {data.weather.source} (meal suggestion only)
              </p>
            </div>
          </div>
          {data.weather.suggestedCuisine && (
            <Link
              href={`/discover?tab=restaurants&cuisine=${encodeURIComponent(data.weather.suggestedCuisine)}`}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-ivory px-4 py-2 text-xs font-bold text-burgundy shadow-sm hover:bg-burgundy hover:text-white transition-colors min-h-[40px]"
            >
              See {data.weather.suggestedCuisine} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </section>
      )}

      {/* Visual Food Category Cards with Real Food Photography */}
      <section className="space-y-3.5">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-xl font-bold text-charcoal" style={{ fontFamily: "var(--font-display)" }}>
              What are you craving?
            </h2>
            <p className="text-xs text-muted">Tap a cuisine to explore matching restaurants &amp; menus.</p>
          </div>
          <Link href="/discover" className="text-xs font-bold text-terracotta hover:underline">
            All filters →
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {CUISINES.map((cuisine) => (
            <Link
              key={cuisine}
              href={`/discover?tab=restaurants&cuisine=${encodeURIComponent(cuisine)}`}
              className="group flex flex-col items-center gap-2 text-center"
            >
              <div className="relative h-20 w-full overflow-hidden rounded-2xl bg-peach shadow-sm">
                <FoodImage
                  src={getCuisineImageUrl(cuisine)}
                  alt={cuisine}
                  cuisine={cuisine}
                  className="h-full w-full object-cover twiggy-img-zoom"
                />
              </div>
              <span className="text-xs font-semibold text-charcoal group-hover:text-burgundy leading-tight">
                {cuisine}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {error && (
        <div className="twiggy-card p-6 text-center space-y-2">
          <p className="text-sm font-medium text-burgundy">{error}</p>
          <button
            type="button"
            onClick={loadHome}
            className="rounded-xl bg-burgundy px-4 py-2 text-xs font-semibold text-white min-h-[40px]"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Recommended Restaurants (Zomato-inspired rich cards with closing countdowns!) */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-xl font-bold text-charcoal" style={{ fontFamily: "var(--font-display)" }}>
              Popular restaurants near you
            </h2>
            <p className="text-xs text-muted">
              Open kitchens in {user?.city || "your city"} with real closing-time countdowns.
            </p>
          </div>
          <Link href="/discover?tab=restaurants" className="text-xs font-bold text-burgundy hover:underline">
            View all →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {loading
            ? Array.from({ length: 3 }).map((_, i) => <RestaurantCardSkeleton key={i} />)
            : data?.recommended_restaurants.map((r) => (
                <RestaurantCard
                  key={r.id}
                  restaurant={r}
                  onClick={() => router.push(`/discover?tab=restaurants&q=${encodeURIComponent(r.name)}&restaurant=${encodeURIComponent(r.id)}`)}
                />
              ))}
        </div>
      </section>

      {/* Trending / Popular Dishes */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-xl font-bold text-charcoal" style={{ fontFamily: "var(--font-display)" }}>
              Trending dishes for you
            </h2>
            <p className="text-xs text-muted">
              Filtered for your {user?.diet || "veg"} profile — click any dish for compact nutrition &amp; allergens.
            </p>
          </div>
          <Link href="/discover" className="text-xs font-bold text-burgundy hover:underline">
            Explore dishes →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => <DishCardSkeleton key={i} />)
            : data?.popular_dishes.map((dish) => <DishCard key={dish.id} dish={dish} />)}
        </div>
      </section>

      {/* Cute Genie AI Assistant Entry Banner */}
      <section className="twiggy-card overflow-hidden bg-peach/75 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="shrink-0 rounded-3xl bg-ivory p-2 shadow-sm twiggy-bob">
            <TwiggyBuddyMascot size={64} />
          </div>
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-burgundy-soft px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-burgundy">
              <Sparkles className="h-3 w-3" /> Genie AI Assistant
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-charcoal" style={{ fontFamily: "var(--font-display)" }}>
              Can&apos;t decide? Let Twiggy pick!
            </h2>
            <p className="text-xs text-muted max-w-md">
              Ask for spicy meals under ₹300, Jain dinners, allergy-safe swaps, or nutrition info — Twiggy prepares your cart safely and never orders without confirmation.
            </p>
          </div>
        </div>
        <Link
          href="/genie"
          className="shrink-0 inline-flex items-center justify-center gap-2 rounded-2xl bg-burgundy px-5 py-3 text-sm font-bold text-white hover:bg-burgundy-dark shadow-sm min-h-[48px]"
        >
          Chat with Genie <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      {/* Offers, Rewards & Play & Win Row */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link href="/rewards" className="twiggy-card twiggy-card-hover p-5 flex flex-col justify-between gap-3 bg-ivory">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-soft px-2.5 py-0.5 text-[10px] font-bold text-amber">
              <Coins className="h-3 w-3" /> Twiggy Rewards
            </span>
            <h3 className="text-lg font-bold text-charcoal" style={{ fontFamily: "var(--font-display)" }}>
              {loading ? "Loading..." : `${data?.coins.available ?? 0} Coins available`}
            </h3>
            <p className="text-xs text-muted">
              Redeem coins for real instant meal vouchers verified by our server ledger.
            </p>
          </div>
          <span className="text-xs font-bold text-terracotta inline-flex items-center gap-1">
            Open Wallet <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>

        <Link href="/rewards" className="twiggy-card twiggy-card-hover p-5 flex flex-col justify-between gap-3 bg-blush/55">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-ivory px-2.5 py-0.5 text-[10px] font-bold text-burgundy">
              <Tag className="h-3 w-3" /> Real Offers
            </span>
            <h3 className="text-lg font-bold text-charcoal" style={{ fontFamily: "var(--font-display)" }}>
              {data?.reward_tiers?.[0]
                ? `${data.reward_tiers[0].coins_required} coins → ₹${data.reward_tiers[0].discount_rupees} off`
                : "Configurable coin offers"}
            </h3>
            <p className="text-xs text-muted">
              Free delivery automatically on orders of ₹499+ after discounts.
            </p>
          </div>
          <span className="text-xs font-bold text-burgundy inline-flex items-center gap-1">
            See Tiers <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>

        <Link href="/play" className="twiggy-card twiggy-card-hover p-5 flex flex-col justify-between gap-3 bg-ivory">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-burgundy-soft px-2.5 py-0.5 text-[10px] font-bold text-burgundy">
              <Gift className="h-3 w-3" /> Play &amp; Win Wednesdays
            </span>
            <h3 className="text-lg font-bold text-charcoal" style={{ fontFamily: "var(--font-display)" }}>
              {data?.play_preview.is_wednesday
                ? "It's open! Play 3 games"
                : `Opens in ${daysLeft ?? "—"} day${daysLeft === 1 ? "" : "s"}`}
            </h3>
            <p className="text-xs text-muted">
              Food Quiz, Scratch &amp; Win, and Spin &amp; Win with real 2-hour coupons (IST).
            </p>
          </div>
          <span className="text-xs font-bold text-burgundy inline-flex items-center gap-1">
            Visit Arcade <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      </section>

      {/* Quick Reorder */}
      {data && data.recent_orders.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-charcoal" style={{ fontFamily: "var(--font-display)" }}>
            Quick reorder
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {data.recent_orders.map((ord) => (
              <div key={ord.id} className="twiggy-card p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-charcoal">{ord.restaurant_name}</span>
                    <span className="rounded-full bg-sand px-2 py-0.5 text-[10px] font-semibold text-muted">
                      {ord.status.replaceAll("_", " ")}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted line-clamp-2">
                    {ord.items.map((i) => `${i.quantity}× ${i.dish_name}`).join(", ")}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-sand-border/60">
                  <span className="text-sm font-bold text-burgundy">₹{ord.total}</span>
                  <button
                    type="button"
                    disabled={reorderingId === ord.id}
                    onClick={() => handleReorder(ord.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-peach px-3.5 py-2 text-xs font-bold text-burgundy hover:bg-burgundy hover:text-white transition-colors min-h-[38px]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {reorderingId === ord.id ? "Adding..." : "Reorder"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
