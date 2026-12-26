"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Bike,
  CheckCircle2,
  Clock,
  FastForward,
  MapPin,
  Phone,
  Radio,
  Utensils,
  XCircle,
} from "lucide-react";
import { ACTIVE_ORDER_FLOW, ORDER_PERSONALITY_MESSAGES } from "@/lib/constants";
import type { OrderDTO } from "@/lib/services/orders.service";
import { useApp } from "@/components/AppProvider";
import { TwiggyBuddyMascot } from "@/components/TwiggyBuddyMascot";
import { OrderSkeleton } from "@/components/TwiggyLoader";

const STEP_LABELS: Record<string, string> = {
  PLACED: "Confirmed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  READY_FOR_PICKUP: "Packed & ready",
  OUT_FOR_DELIVERY: "On the way",
  DELIVERED: "Delivered",
};

export default function OrderTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const { notify } = useApp();
  const [order, setOrder] = useState<OrderDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connectionMode, setConnectionMode] = useState<"sse" | "polling">("sse");
  const [busy, setBusy] = useState(false);

  const fetchOrder = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${id}`, { cache: "no-store" });
      if (!res.ok) {
        const d = (await res.json()) as { error?: string };
        setError(d.error || "Order not found.");
        return;
      }
      const d = (await res.json()) as { order: OrderDTO };
      setOrder(d.order);
      setError(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchOrder();
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    const startPolling = () => {
      setConnectionMode("polling");
      if (!pollTimer) {
        pollTimer = setInterval(fetchOrder, 5000);
      }
    };

    if (typeof EventSource === "undefined") {
      startPolling();
      return () => {
        if (pollTimer) clearInterval(pollTimer);
      };
    }

    const es = new EventSource(`/api/orders/${id}/stream`);
    es.addEventListener("order", (evt) => {
      try {
        const next = JSON.parse((evt as MessageEvent).data) as OrderDTO;
        setOrder(next);
        setConnectionMode("sse");
      } catch {
        // ignore parse glitch
      }
    });
    es.onerror = () => {
      es.close();
      startPolling();
    };

    return () => {
      es.close();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [id, fetchOrder]);

  const handleAdvance = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "advance" }),
      });
      const d = (await res.json()) as { order?: OrderDTO; error?: string };
      if (res.ok && d.order) {
        setOrder(d.order);
        const msg = ORDER_PERSONALITY_MESSAGES[d.order.status]?.title || d.order.status;
        notify(msg, "success");
      } else {
        notify(d.error || "Could not advance status.", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel", reason: "Cancelled by user from tracking page" }),
      });
      const d = (await res.json()) as { order?: OrderDTO; error?: string };
      if (res.ok && d.order) {
        setOrder(d.order);
        notify("Order cancelled.", "info");
      } else {
        notify(d.error || "Could not cancel order.", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <OrderSkeleton />;
  if (error || !order) {
    return (
      <div className="twiggy-card p-10 text-center space-y-3">
        <p className="font-semibold text-burgundy">{error || "Order not found."}</p>
        <Link href="/orders" className="text-sm font-semibold text-charcoal underline">
          Back to My Orders
        </Link>
      </div>
    );
  }

  const currentIdx = ACTIVE_ORDER_FLOW.indexOf(order.status);
  const canCancel = order.status === "PLACED" || order.status === "ACCEPTED";
  const canAdvance = order.status !== "DELIVERED" && order.status !== "CANCELLED";
  const personality = ORDER_PERSONALITY_MESSAGES[order.status];

  return (
    <div className="space-y-6 twiggy-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/orders"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-burgundy"
        >
          <ArrowLeft className="h-4 w-4" /> My Orders
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-soft px-3 py-1 text-[11px] font-semibold text-sage">
          <Radio className="h-3.5 w-3.5" />
          Live updates: {connectionMode === "sse" ? "SSE connected" : "Polling fallback"}
        </span>
      </div>

      {/* Friendly Twiggy Order Status Hero */}
      <div className="twiggy-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="shrink-0 rounded-2xl bg-peach p-2 twiggy-bob hidden sm:block">
              <TwiggyBuddyMascot size={54} />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wide text-terracotta">
                Order {order.id} • {order.restaurant_name}
              </p>
              <h1
                className="text-2xl sm:text-3xl font-bold text-charcoal leading-tight"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {personality.title}
              </h1>
              <p className="text-sm text-muted">{personality.subtitle}</p>
            </div>
          </div>

          <div className="rounded-2xl bg-peach/70 px-5 py-3 text-left sm:text-right shrink-0">
            <div className="text-xs text-muted flex sm:justify-end items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> Estimated arrival
            </div>
            <div className="text-2xl font-bold text-burgundy">
              {order.status === "DELIVERED"
                ? "Arrived!"
                : order.status === "CANCELLED"
                ? "—"
                : `~${order.eta_minutes} min`}
            </div>
            <div className="text-[11px] text-muted">
              Placed {new Date(order.placed_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
            </div>
          </div>
        </div>

        {/* Visual Progress Timeline */}
        {order.status !== "CANCELLED" ? (
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-1">
            {ACTIVE_ORDER_FLOW.map((step, i) => {
              const done = currentIdx >= i;
              const active = currentIdx === i;
              return (
                <div
                  key={step}
                  className={`rounded-2xl border p-3 text-center transition-colors ${
                    active
                      ? "border-burgundy bg-burgundy text-white shadow-sm"
                      : done
                      ? "border-sage/30 bg-sage-soft text-sage"
                      : "border-sand-border bg-white text-muted"
                  }`}
                >
                  <CheckCircle2
                    className={`mx-auto h-5 w-5 mb-1 ${done ? "" : "opacity-30"}`}
                  />
                  <div className="text-[11px] font-semibold leading-tight">
                    {STEP_LABELS[step]}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl bg-sand p-4 text-sm text-charcoal flex items-center gap-2">
            <XCircle className="h-5 w-5 text-burgundy shrink-0" />
            <span>{order.cancel_reason || "This order was cancelled."}</span>
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sand-border/60 pt-4">
          <p className="text-xs text-muted">
            Last updated: {new Date(order.updated_at).toLocaleString("en-IN")}
          </p>
          <div className="flex flex-wrap gap-2">
            {canCancel && (
              <button
                type="button"
                disabled={busy}
                onClick={handleCancel}
                className="rounded-xl border border-burgundy/40 bg-burgundy-soft px-4 py-2 text-xs font-bold text-burgundy hover:bg-burgundy hover:text-white min-h-[42px]"
              >
                Cancel Order
              </button>
            )}
            {canAdvance && (
              <button
                type="button"
                disabled={busy}
                onClick={handleAdvance}
                className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta px-4 py-2 text-xs font-bold text-white hover:bg-terracotta-light min-h-[42px]"
              >
                <FastForward className="h-3.5 w-3.5" />
                Advance Status (Kitchen Demo)
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Delivery Details & Saved Preferences */}
        <div className="twiggy-card p-5 space-y-4">
          <h2 className="text-base font-bold text-charcoal">Delivery details</h2>
          <div className="flex items-start gap-2.5 text-sm">
            <MapPin className="h-4 w-4 text-terracotta shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-charcoal">Delivery address</div>
              <p className="text-xs text-muted">{order.delivery_address}</p>
            </div>
          </div>

          {(order.delivery_instruction || order.custom_instruction || order.cutlery_needed || order.contactless) && (
            <div className="rounded-2xl bg-peach/55 p-3.5 text-xs space-y-1">
              <div className="font-bold text-charcoal flex items-center gap-1.5">
                <Utensils className="h-3.5 w-3.5 text-terracotta" />
                Your preferences
              </div>
              {order.delivery_instruction && (
                <p className="text-charcoal/85">
                  Instruction: <strong>{order.delivery_instruction}</strong>
                  {order.custom_instruction ? ` — ${order.custom_instruction}` : ""}
                </p>
              )}
              <p className="text-muted">
                Cutlery: {order.cutlery_needed ? "Yes" : "No cutlery"}
                {order.napkins_needed ? " • Napkins included" : ""}
                {order.contactless ? " • Contactless delivery" : ""}
              </p>
            </div>
          )}

          {order.partner_name ? (
            <div className="rounded-2xl bg-cream p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-burgundy shadow-sm">
                  <Bike className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-charcoal">{order.partner_name}</p>
                  <p className="text-xs text-muted">{order.partner_vehicle}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-burgundy">
                <Phone className="h-3.5 w-3.5" /> {order.partner_phone}
              </span>
            </div>
          ) : (
            <p className="rounded-2xl bg-cream p-3 text-xs text-muted">
              A delivery partner will be assigned once your meal is ready for pickup.
            </p>
          )}

          <p className="rounded-xl bg-ivory border border-sand-border/80 p-3 text-[11px] text-muted">
            <strong>Live GPS note:</strong> A live GPS location source is not connected. We never fabricate driver map movement — milestones above come directly from real backend status events.
          </p>
        </div>

        {/* Bill Summary & Event Log */}
        <div className="twiggy-card p-5 space-y-4">
          <h2 className="text-base font-bold text-charcoal">Bill summary &amp; event log</h2>
          <div className="space-y-1.5 text-xs border-b border-sand-border pb-3">
            {order.items.map((i) => (
              <div key={i.id} className="flex justify-between text-sm">
                <span>
                  {i.quantity}× {i.dish_name}
                </span>
                <span className="font-medium">₹{i.unit_price * i.quantity}</span>
              </div>
            ))}
            <div className="pt-2 space-y-1 text-muted">
              <div className="flex justify-between">
                <span>Item total</span>
                <span>₹{order.subtotal}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-sage font-semibold">
                  <span>Discount {order.coupon_code ? `(${order.coupon_code})` : ""}</span>
                  <span>−₹{order.discount}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>GST (5%)</span>
                <span>₹{order.tax}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery fee</span>
                <span>₹{order.delivery_fee}</span>
              </div>
              {order.distance_surcharge > 0 && (
                <div className="flex justify-between text-amber font-medium">
                  <span>Long-distance charge (&gt; 13 km)</span>
                  <span>₹{order.distance_surcharge}</span>
                </div>
              )}
              {order.rain_surcharge > 0 && (
                <div className="flex justify-between text-burgundy font-medium">
                  <span>Rain surcharge</span>
                  <span>₹{order.rain_surcharge}</span>
                </div>
              )}
              {order.tip_amount > 0 && (
                <div className="flex justify-between text-sage font-medium">
                  <span>Delivery partner tip ❤️</span>
                  <span>₹{order.tip_amount}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Packaging fee</span>
                <span>₹{order.packaging_fee ?? 0}</span>
              </div>
            </div>
            <div className="flex justify-between pt-2 text-sm font-bold text-burgundy border-t border-sand-border/60">
              <span>Total paid ({order.payment_method === "upi_demo" ? "UPI Demo" : "Cash on Delivery"})</span>
              <span>₹{order.total}</span>
            </div>
          </div>

          <div className="space-y-2">
            {order.events.map((ev) => (
              <div key={ev.id} className="flex items-start justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-charcoal">
                    {STEP_LABELS[ev.status] || ev.status.replaceAll("_", " ")}
                  </span>
                  <span className="ml-1.5 text-muted">— {ev.note}</span>
                </div>
                <span className="shrink-0 text-[10px] text-muted">
                  {new Date(ev.created_at).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
