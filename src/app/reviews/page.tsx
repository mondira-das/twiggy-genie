"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Camera,
  Coins,
  Flag,
  ShieldCheck,
  Star,
  ThumbsUp,
  Video,
} from "lucide-react";
import type { ReviewDTO } from "@/lib/services/reviews.service";
import { useApp } from "@/components/AppProvider";
import { TwiggyLoader } from "@/components/TwiggyLoader";

interface EligibleOrder {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  placed_at: string;
  already_reviewed: boolean;
  items: Array<{ dish_id: string; dish_name: string }>;
}

export default function ReviewsPage() {
  const { notify } = useApp();
  const [reviews, setReviews] = useState<ReviewDTO[]>([]);
  const [rates, setRates] = useState({ text: 15, photo: 10, video: 20 });
  const [eligible, setEligible] = useState<EligibleOrder[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [minRating, setMinRating] = useState("");
  const [mediaFilter, setMediaFilter] = useState<"" | "any" | "photo" | "video">("");

  // Form
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [restaurantId, setRestaurantId] = useState("R001");
  const [dishId, setDishId] = useState("");
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const loadReviews = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (minRating) params.set("minRating", minRating);
    if (mediaFilter === "any") params.set("mediaOnly", "true");
    if (mediaFilter === "photo" || mediaFilter === "video") params.set("mediaType", mediaFilter);

    fetch(`/api/reviews?${params.toString()}`, { cache: "no-store" })
      .then((r) => r.json())
      .then(
        (d: {
          reviews: ReviewDTO[];
          coin_rates: { text: number; photo: number; video: number };
          eligible_orders: EligibleOrder[];
        }) => {
          setReviews(d.reviews || []);
          if (d.coin_rates) setRates(d.coin_rates);
          setEligible(d.eligible_orders || []);
          if (d.eligible_orders?.[0] && !selectedOrderId) {
            const first = d.eligible_orders.find((o) => !o.already_reviewed) || d.eligible_orders[0];
            setSelectedOrderId(first.id);
            setRestaurantId(first.restaurant_id);
            setDishId(first.items[0]?.dish_id || "");
          }
        }
      )
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minRating, mediaFilter]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const selectedOrder = eligible.find((o) => o.id === selectedOrderId);
  const hasPhoto = files.some((f) => f.type.startsWith("image/"));
  const hasVideo = files.some((f) => f.type.startsWith("video/"));
  const potentialCoins =
    selectedOrder && !selectedOrder.already_reviewed
      ? rates.text + (hasPhoto ? rates.photo : 0) + (hasVideo ? rates.video : 0)
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("restaurant_id", restaurantId);
      if (dishId) form.append("dish_id", dishId);
      if (selectedOrderId) form.append("order_id", selectedOrderId);
      form.append("rating", String(rating));
      form.append("title", title);
      form.append("body", body);
      for (const f of files) form.append("media", f);

      const res = await fetch("/api/reviews", { method: "POST", body: form });
      const d = (await res.json()) as { rewardNote?: string; error?: string };
      if (!res.ok) {
        notify(d.error || "Could not submit review.", "error");
        return;
      }
      notify(d.rewardNote || "Review submitted!", "success");
      setTitle("");
      setBody("");
      setFiles([]);
      loadReviews();
    } finally {
      setSubmitting(false);
    }
  };

  const handleHelpful = async (reviewId: string) => {
    const res = await fetch(`/api/reviews/${reviewId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "helpful" }),
    });
    if (res.ok) {
      const d = (await res.json()) as { helpful_count: number; viewer_voted_helpful: boolean };
      setReviews((prev) =>
        prev.map((r) => (r.id === reviewId ? { ...r, ...d } : r))
      );
    }
  };

  const handleReport = async (reviewId: string) => {
    const res = await fetch(`/api/reviews/${reviewId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "report" }),
    });
    if (res.ok) {
      notify("Reported for moderation review. Thank you!", "info");
    }
  };

  return (
    <div className="space-y-6 twiggy-fade-in">
      <div>
        <h1 className="text-3xl font-bold text-charcoal" style={{ fontFamily: "var(--font-display)" }}>
          Community Reviews
        </h1>
        <p className="text-sm text-muted">
          Share honest food notes, photos, or short videos. Verified delivered orders earn Twiggy Coins.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[400px_1fr] gap-6 items-start">
        {/* Write a Review Card */}
        <form onSubmit={handleSubmit} className="twiggy-card p-5 space-y-4">
          <h2 className="text-lg font-bold text-charcoal">Write a review</h2>

          {/* Clear pre-submission reward banner */}
          <div className="rounded-2xl bg-amber-soft p-3.5 text-xs text-charcoal space-y-1">
            <div className="font-bold text-amber flex items-center gap-1.5">
              <Coins className="h-4 w-4" />
              Potential reward: +{potentialCoins} Twiggy Coins
            </div>
            <p className="text-[11px] text-charcoal/80">
              Verified order: +{rates.text} • Photo bonus: +{rates.photo} • Video bonus: +{rates.video}. Duplicate rewards and spam are blocked automatically.
            </p>
          </div>

          {eligible.length > 0 && (
            <label className="block text-xs font-medium text-muted space-y-1">
              <span>Link a delivered order (for Verified badge &amp; coins)</span>
              <select
                value={selectedOrderId}
                onChange={(e) => {
                  const oid = e.target.value;
                  setSelectedOrderId(oid);
                  const found = eligible.find((o) => o.id === oid);
                  if (found) {
                    setRestaurantId(found.restaurant_id);
                    setDishId(found.items[0]?.dish_id || "");
                  }
                }}
                className="w-full rounded-xl border border-sand-border bg-white px-3 py-2.5 text-xs text-charcoal"
              >
                <option value="">General review (no coins)</option>
                {eligible.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.restaurant_name} ({o.id}) {o.already_reviewed ? "— already rewarded" : "— eligible"}
                  </option>
                ))}
              </select>
            </label>
          )}

          {selectedOrder && selectedOrder.items.length > 0 && (
            <label className="block text-xs font-medium text-muted space-y-1">
              <span>Dish (optional)</span>
              <select
                value={dishId}
                onChange={(e) => setDishId(e.target.value)}
                className="w-full rounded-xl border border-sand-border bg-white px-3 py-2.5 text-xs text-charcoal"
              >
                <option value="">Entire restaurant</option>
                {selectedOrder.items.map((it) => (
                  <option key={it.dish_id} value={it.dish_id}>
                    {it.dish_name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="space-y-1">
            <span className="text-xs font-medium text-muted">Your rating</span>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-label={`Rate ${s} stars`}
                  onClick={() => setRating(s)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-sand-border bg-white hover:bg-terracotta-soft"
                >
                  <Star
                    className={`h-5 w-5 ${
                      s <= rating ? "fill-terracotta text-terracotta" : "text-muted/40"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Short headline (e.g. Warm and crisp!)"
            className="w-full rounded-xl border border-sand-border bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
          />

          <textarea
            required
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share taste, spice, packaging, or delivery thoughts..."
            className="w-full rounded-xl border border-sand-border bg-white px-3.5 py-2.5 text-sm"
          />

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted flex items-center gap-1.5">
              <Camera className="h-3.5 w-3.5" /> Add photos (≤5 MB JPG/PNG/WebP) or short videos (≤20 MB MP4/WebM)
            </label>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
              onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 4))}
              className="w-full text-xs text-muted file:mr-3 file:rounded-xl file:border-0 file:bg-sand file:px-3 file:py-2 file:text-xs file:font-semibold file:text-charcoal"
            />
            {files.length > 0 && (
              <p className="text-[11px] text-sage font-medium">
                {files.length} file{files.length === 1 ? "" : "s"} selected
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-burgundy px-4 py-3 text-sm font-semibold text-white hover:bg-burgundy-dark disabled:opacity-50 min-h-[48px]"
          >
            {submitting ? "Submitting..." : "Post Review"}
          </button>
        </form>

        {/* Reviews Feed */}
        <div className="space-y-4">
          <div className="twiggy-card p-3.5 flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by rating"
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              className="rounded-xl border border-sand-border bg-white px-3 py-2 text-xs font-medium min-h-[38px]"
            >
              <option value="">All ratings</option>
              <option value="5">5 stars</option>
              <option value="4">4+ stars</option>
              <option value="3">3+ stars</option>
            </select>
            {[
              { key: "", label: "All" },
              { key: "any", label: "With media" },
              { key: "photo", label: "Photos" },
              { key: "video", label: "Videos" },
            ].map((f) => (
              <button
                key={f.label}
                type="button"
                onClick={() => setMediaFilter(f.key as "" | "any" | "photo" | "video")}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold min-h-[38px] ${
                  mediaFilter === f.key
                    ? "bg-burgundy text-white"
                    : "bg-sand text-charcoal hover:bg-terracotta-soft"
                }`}
              >
                {f.key === "video" && <Video className="h-3.5 w-3.5" />}
                {f.key === "photo" && <Camera className="h-3.5 w-3.5" />}
                {f.label}
              </button>
            ))}
          </div>

          {loading ? (
            <TwiggyLoader compact message="Loading reviews..." />
          ) : reviews.length === 0 ? (
            <div className="twiggy-card p-10 text-center space-y-1">
              <p className="font-semibold text-charcoal">No reviews yet</p>
              <p className="text-xs text-muted">Be the first to share a verified meal review and earn Twiggy Coins!</p>
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map((rv) => (
                <article key={rv.id} className="twiggy-card p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-charcoal">{rv.title}</span>
                        {rv.verified_purchase && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sage-soft px-2 py-0.5 text-[10px] font-bold text-sage">
                            <ShieldCheck className="h-3 w-3" /> Verified order
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted">
                        By {rv.user_name} • {rv.restaurant_name}
                        {rv.dish_name ? ` — ${rv.dish_name}` : ""}
                      </p>
                    </div>
                    <span className="rounded-full bg-terracotta-soft px-2.5 py-1 text-xs font-bold text-terracotta">
                      ★ {rv.rating}/5
                    </span>
                  </div>

                  <p className="text-sm text-charcoal/85 leading-relaxed">{rv.body}</p>

                  {rv.media.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {rv.media.map((m) =>
                        m.media_type === "photo" ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={m.id}
                            src={m.url}
                            alt="Review upload"
                            className="h-36 w-full rounded-xl object-cover border border-sand-border"
                          />
                        ) : (
                          <video
                            key={m.id}
                            src={m.url}
                            controls
                            className="h-36 w-full rounded-xl bg-charcoal object-cover border border-sand-border"
                          />
                        )
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-sand-border text-xs">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleHelpful(rv.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-semibold min-h-[36px] ${
                          rv.viewer_voted_helpful
                            ? "bg-burgundy text-white"
                            : "bg-sand text-charcoal hover:bg-burgundy-soft"
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        Helpful ({rv.helpful_count})
                      </button>
                      {rv.coins_awarded > 0 && (
                        <span className="text-[11px] font-semibold text-amber">
                          +{rv.coins_awarded} coins earned
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleReport(rv.id)}
                      className="inline-flex items-center gap-1 text-muted hover:text-burgundy"
                    >
                      <Flag className="h-3 w-3" /> Report
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
