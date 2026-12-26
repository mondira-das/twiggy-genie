"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Utensils,
} from "lucide-react";
import {
  DELIVERY_INSTRUCTIONS,
  PAYMENT_METHODS,
  TIP_PRESETS,
} from "@/lib/constants";
import type { CouponDTO } from "@/lib/services/rewards.service";
import type { OrderDTO, OrderPreviewDTO } from "@/lib/services/orders.service";
import { useApp } from "./AppProvider";
import { TwiggyBuddyMascot } from "./TwiggyBuddyMascot";

export function CartPanel({
  onOrderPlaced,
  compact = false,
}: {
  onOrderPlaced?: (orderId: string) => void;
  compact?: boolean;
}) {
  const { cart, user, updateCartQty, clearCartClient, refreshCart, notify } = useApp();
  const router = useRouter();

  const [couponInput, setCouponInput] = useState("");
  const [availableCoupons, setAvailableCoupons] = useState<CouponDTO[]>([]);
  const [deliveryInstruction, setDeliveryInstruction] = useState<string>("Leave at the door");
  const [customInstruction, setCustomInstruction] = useState("");
  const [cutleryNeeded, setCutleryNeeded] = useState(false);
  const [napkinsNeeded, setNapkinsNeeded] = useState(false);
  const [contactless, setContactless] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "upi_demo">("cod");
  const [tipMode, setTipMode] = useState<"none" | "preset" | "other">("none");
  const [tipPreset, setTipPreset] = useState<number>(0);
  const [customTip, setCustomTip] = useState("");

  const activeTipAmount =
    tipMode === "preset"
      ? tipPreset
      : tipMode === "other"
      ? Math.max(0, Math.min(5000, Math.round(Number(customTip) || 0)))
      : 0;

  const [preview, setPreview] = useState<OrderPreviewDTO | null>(null);
  const [placedOrder, setPlacedOrder] = useState<OrderDTO | null>(null);
  const [busy, setBusy] = useState(false);
  const [hvAcknowledged, setHvAcknowledged] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/rewards", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { coupons?: CouponDTO[] } | null) => {
        if (d?.coupons) {
          setAvailableCoupons(d.coupons.filter((c) => c.is_usable));
        }
      })
      .catch(() => {});
  }, []);

  const handlePreview = async () => {
    setBusy(true);
    setErrorMsg(null);
    setHvAcknowledged(false);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "preview",
          coupon_code: couponInput.trim() || null,
          delivery_instruction: deliveryInstruction,
          custom_instruction: customInstruction.trim() || null,
          cutlery_needed: cutleryNeeded,
          napkins_needed: napkinsNeeded,
          contactless,
          payment_method: paymentMethod,
          tip_amount: activeTipAmount,
        }),
      });
      const data = (await res.json()) as { preview?: OrderPreviewDTO; error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || "Could not preview order.");
        return;
      }
      setPreview(data.preview ?? null);
    } catch {
      setErrorMsg("Network error while creating preview.");
    } finally {
      setBusy(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!preview) return;
    if (preview.requires_high_value_confirm && !hvAcknowledged) {
      setErrorMsg(
        `Please tick the extra confirmation box for orders of ₹${preview.high_value_threshold} or more.`
      );
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "place",
          confirmation_id: preview.confirmation_id,
          confirm_high_value: hvAcknowledged,
        }),
      });
      const data = (await res.json()) as { order?: OrderDTO; error?: string };
      if (!res.ok || !data.order) {
        setErrorMsg(data.error || "Could not place order.");
        return;
      }
      // Show success experience ONLY after backend confirms the order
      setPlacedOrder(data.order);
      setPreview(null);
      setCouponInput("");
      await refreshCart();
      notify("Yay! Your order is confirmed! ❤️", "success");
    } catch {
      setErrorMsg("Network error while placing order.");
    } finally {
      setBusy(false);
    }
  };

  // Verified Order Placement Success Screen
  if (placedOrder) {
    return (
      <div className={`twiggy-card flex flex-col items-center justify-center text-center gap-4 ${compact ? "p-5" : "p-6"} twiggy-pop`}>
        <div className="rounded-full bg-peach p-3 twiggy-bob">
          <TwiggyBuddyMascot size={64} />
        </div>
        <div className="space-y-1">
          <h2
            className="text-xl font-bold text-burgundy"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Yay! Your order is confirmed! ❤️
          </h2>
          <p className="text-xs text-muted max-w-xs mx-auto">
            Thank you for ordering with Twiggy. We&apos;re getting your delicious food ready!
          </p>
        </div>

        <div className="w-full rounded-2xl bg-cream p-3.5 text-left text-xs space-y-2">
          <div className="flex justify-between">
            <span className="text-muted">Order ID</span>
            <span className="font-mono font-bold text-charcoal">{placedOrder.id}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Restaurant</span>
            <span className="font-semibold text-charcoal">{placedOrder.restaurant_name}</span>
          </div>
          <div className="border-t border-sand-border pt-2 space-y-1">
            {placedOrder.items.map((it) => (
              <div key={it.id} className="flex justify-between text-charcoal/85">
                <span>
                  {it.quantity}× {it.dish_name}
                </span>
                <span>₹{it.unit_price * it.quantity}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-between border-t border-sand-border pt-2 font-bold text-burgundy">
            <span>Total paid</span>
            <span>₹{placedOrder.total}</span>
          </div>
          <div className="flex justify-between text-muted">
            <span>Estimated delivery</span>
            <span className="font-semibold text-sage">~{placedOrder.eta_minutes} mins</span>
          </div>
        </div>

        <div className="w-full flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              const id = placedOrder.id;
              setPlacedOrder(null);
              if (onOrderPlaced) onOrderPlaced(id);
              else router.push(`/orders/${id}`);
            }}
            className="w-full rounded-2xl bg-burgundy px-4 py-3 text-sm font-bold text-white hover:bg-burgundy-dark min-h-[46px]"
          >
            Track Order Live
          </button>
          <button
            type="button"
            onClick={() => setPlacedOrder(null)}
            className="w-full rounded-xl py-2 text-xs font-medium text-muted hover:text-charcoal"
          >
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`twiggy-card flex flex-col ${compact ? "p-4" : "p-5"} h-full`}>
      <div className="flex items-center justify-between gap-2 border-b border-sand-border pb-3">
        <div>
          <h2 className="text-base font-bold text-charcoal flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-burgundy" />
            Your Cart
          </h2>
          {cart?.restaurant_name && (
            <p className="text-xs text-muted">{cart.restaurant_name}</p>
          )}
        </div>
        {cart && cart.items.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setPreview(null);
              clearCartClient();
            }}
            aria-label="Clear cart"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted hover:bg-sand hover:text-burgundy"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>

      {!cart || cart.items.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-peach text-terracotta">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-charcoal">Your cart is empty</p>
          <p className="mt-1 text-xs text-muted max-w-[200px]">
            Add a dish or ask Twiggy for a delicious suggestion.
          </p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col gap-3 pt-3 overflow-y-auto pr-0.5">
          {/* Items */}
          <ul className="space-y-2">
            {cart.items.map((item) => (
              <li
                key={item.dish_id}
                className="flex items-center justify-between gap-2 rounded-xl bg-cream p-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs sm:text-sm font-semibold text-charcoal truncate">
                    {item.dish_name}
                  </p>
                  <p className="text-[11px] text-muted">
                    ₹{item.unit_price} × {item.quantity} ={" "}
                    <strong className="text-charcoal">₹{item.line_total}</strong>
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 rounded-xl border border-sand-border bg-white p-0.5">
                  <button
                    type="button"
                    aria-label={`Decrease quantity of ${item.dish_name}`}
                    onClick={() => {
                      setPreview(null);
                      updateCartQty(item.dish_id, item.quantity - 1);
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-sand text-charcoal"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-5 text-center text-xs font-bold">{item.quantity}</span>
                  <button
                    type="button"
                    aria-label={`Increase quantity of ${item.dish_name}`}
                    onClick={() => {
                      setPreview(null);
                      updateCartQty(item.dish_id, item.quantity + 1);
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-sand text-charcoal"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {/* Coupons */}
          <div className="space-y-1.5">
            <label htmlFor="cart-coupon" className="text-[11px] font-semibold text-charcoal flex items-center gap-1">
              <Tag className="h-3.5 w-3.5 text-terracotta" />
              Offers &amp; Coupons
            </label>
            <input
              id="cart-coupon"
              value={couponInput}
              onChange={(e) => {
                setPreview(null);
                setCouponInput(e.target.value.toUpperCase());
              }}
              placeholder="Enter code (e.g. TWG-XXXX)"
              className="w-full rounded-xl border border-sand-border bg-white px-3 py-2 text-xs font-medium uppercase tracking-wide text-charcoal placeholder:normal-case placeholder:text-muted/60"
            />
            {availableCoupons.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {availableCoupons.slice(0, 3).map((c) => {
                  const shortBy = Math.max(0, c.min_order - cart.subtotal);
                  return (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => {
                        setPreview(null);
                        setCouponInput(c.code);
                      }}
                      className="rounded-lg bg-peach px-2 py-1 text-[10px] font-bold text-burgundy hover:bg-terracotta hover:text-white transition-colors"
                    >
                      {shortBy > 0 ? `${c.code} (add ₹${shortBy})` : `Apply ${c.code}`}
                    </button>
                  );
                })}
              </div>
            )}
            {(() => {
              const typed = couponInput.trim().toUpperCase();
              const matched = availableCoupons.find((c) => c.code.toUpperCase() === typed);
              if (matched && cart.subtotal < matched.min_order) {
                return (
                  <p className="text-[11px] font-medium text-amber">
                    Add <strong>₹{matched.min_order - cart.subtotal} more</strong> to unlock{" "}
                    <strong>{matched.code}</strong> (min order ₹{matched.min_order}).
                  </p>
                );
              }
              return null;
            })()}
          </div>

          {/* Friendly Long-Distance (> 13 km) & Rain Notifications */}
          {(cart.long_distance_message || preview?.long_distance_message) && (
            <div className="rounded-2xl border border-amber/30 bg-amber-soft p-3 text-xs font-medium text-charcoal flex items-start gap-2">
              <MapPin className="h-4 w-4 text-amber shrink-0 mt-0.5" />
              <span>{preview?.long_distance_message || cart.long_distance_message}</span>
            </div>
          )}
          {(cart.is_raining || preview?.is_raining) && (
            <div className="rounded-2xl border border-burgundy/20 bg-blush p-3 text-xs font-medium text-burgundy">
              {preview?.rain_message || cart.rain_message}
            </div>
          )}

          {/* Delivery Instructions & Cutlery (before preview) */}
          {!preview && (
            <div className="rounded-2xl bg-peach/50 p-3 space-y-2.5 text-xs">
              <div className="font-semibold text-charcoal flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-terracotta" />
                Delivery instructions
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DELIVERY_INSTRUCTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setDeliveryInstruction(opt)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      deliveryInstruction === opt
                        ? "bg-burgundy text-white"
                        : "bg-ivory text-charcoal hover:bg-sand"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              <input
                value={customInstruction}
                onChange={(e) => setCustomInstruction(e.target.value)}
                placeholder="Add an optional custom note (e.g. ring bell once)"
                maxLength={200}
                className="w-full rounded-xl border border-sand-border bg-ivory px-3 py-1.5 text-[11px] text-charcoal"
              />

              <div className="pt-1 border-t border-sand-border/60 space-y-1.5">
                <div className="font-semibold text-charcoal flex items-center gap-1.5">
                  <Utensils className="h-3.5 w-3.5 text-terracotta" />
                  Do you need cutlery?
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCutleryNeeded(true)}
                    className={`flex-1 rounded-xl py-1.5 text-[11px] font-semibold ${
                      cutleryNeeded ? "bg-sage text-white" : "bg-ivory text-charcoal border border-sand-border"
                    }`}
                  >
                    Yes, please
                  </button>
                  <button
                    type="button"
                    onClick={() => setCutleryNeeded(false)}
                    className={`flex-1 rounded-xl py-1.5 text-[11px] font-semibold ${
                      !cutleryNeeded ? "bg-burgundy text-white" : "bg-ivory text-charcoal border border-sand-border"
                    }`}
                  >
                    No cutlery needed
                  </button>
                </div>
                <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-charcoal">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={napkinsNeeded}
                      onChange={(e) => setNapkinsNeeded(e.target.checked)}
                      className="accent-burgundy"
                    />
                    Include napkins
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={contactless}
                      onChange={(e) => setContactless(e.target.checked)}
                      className="accent-burgundy"
                    />
                    Contactless delivery
                  </label>
                </div>
              </div>

              <div className="pt-1 border-t border-sand-border/60 space-y-1.5">
                <div className="font-semibold text-charcoal flex items-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5 text-terracotta" />
                  Payment method
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {PAYMENT_METHODS.map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`rounded-xl p-2 text-left text-[10px] leading-tight transition-colors ${
                        paymentMethod === pm.id
                          ? "bg-burgundy text-white font-semibold"
                          : "bg-ivory text-charcoal border border-sand-border"
                      }`}
                    >
                      <div>{pm.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Delivery partner tip */}
              <div className="pt-1 border-t border-sand-border/60 space-y-1.5">
                <div className="font-semibold text-charcoal">
                  A tip for your delivery partner ❤️
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TIP_PRESETS.map((amt) => {
                    const selected = tipMode === "preset" && tipPreset === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => {
                          setPreview(null);
                          setTipMode("preset");
                          setTipPreset(amt);
                        }}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                          selected
                            ? "bg-burgundy text-white"
                            : "bg-ivory text-charcoal border border-sand-border hover:border-terracotta"
                        }`}
                      >
                        ₹{amt}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setPreview(null);
                      setTipMode("other");
                    }}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                      tipMode === "other"
                        ? "bg-burgundy text-white"
                        : "bg-ivory text-charcoal border border-sand-border hover:border-terracotta"
                    }`}
                  >
                    Other
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreview(null);
                      setTipMode("none");
                      setTipPreset(0);
                      setCustomTip("");
                    }}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                      tipMode === "none"
                        ? "bg-burgundy text-white"
                        : "bg-ivory text-charcoal border border-sand-border hover:border-terracotta"
                    }`}
                  >
                    No tip
                  </button>
                </div>
                {tipMode === "other" && (
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={customTip}
                    onChange={(e) => {
                      setPreview(null);
                      setCustomTip(e.target.value);
                    }}
                    placeholder="Enter custom tip amount (₹)"
                    aria-label="Custom delivery partner tip"
                    className="w-full rounded-xl border border-sand-border bg-ivory px-3 py-1.5 text-[11px] text-charcoal"
                  />
                )}
              </div>
            </div>
          )}

          {/* Transparent Bill Breakdown */}
          <div className="rounded-2xl bg-cream p-3.5 text-xs space-y-1.5">
            <div className="flex justify-between text-muted">
              <span>Item total</span>
              <span>₹{cart.subtotal}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>Discount</span>
              <span className={preview && preview.discount > 0 ? "font-semibold text-sage" : ""}>
                {preview && preview.discount > 0 ? `−₹${preview.discount}` : "₹0"}
              </span>
            </div>
            <div className="flex justify-between text-muted">
              <span>GST (5%)</span>
              <span>₹{preview?.tax ?? cart.tax}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>Delivery fee</span>
              <span>
                {(preview?.delivery_fee ?? cart.delivery_fee) === 0
                  ? "₹0 (Free)"
                  : `₹${preview?.delivery_fee ?? cart.delivery_fee}`}
              </span>
            </div>
            {((preview?.distance_surcharge ?? cart.distance_surcharge) > 0) && (
              <div className="flex justify-between text-amber font-medium">
                <span>Long-distance charge (&gt; 13 km)</span>
                <span>₹{preview?.distance_surcharge ?? cart.distance_surcharge}</span>
              </div>
            )}
            {((preview?.rain_surcharge ?? cart.rain_surcharge) > 0) && (
              <div className="flex justify-between text-burgundy font-medium">
                <span>Rain surcharge</span>
                <span>₹{preview?.rain_surcharge ?? cart.rain_surcharge}</span>
              </div>
            )}
            <div className="flex justify-between text-muted">
              <span>Packaging fee</span>
              <span>₹{preview?.packaging_fee ?? cart.packaging_fee ?? 0}</span>
            </div>
            {((preview?.tip_amount ?? activeTipAmount) > 0) && (
              <div className="flex justify-between text-sage font-medium">
                <span>Delivery partner tip ❤️</span>
                <span>₹{preview?.tip_amount ?? activeTipAmount}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-sand-border pt-2 text-sm font-bold text-burgundy">
              <span>Total payable</span>
              <span>₹{preview?.total ?? (cart.estimated_total + activeTipAmount)}</span>
            </div>
            {cart.eta_minutes && (
              <p className="text-[11px] text-muted pt-0.5">
                Est. delivery ~{cart.eta_minutes} min to {user?.city}
                {cart.distance_km !== null ? ` (${cart.distance_km} km)` : ""}
              </p>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-burgundy-soft p-2.5 text-xs font-medium text-burgundy flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!preview ? (
            <button
              type="button"
              disabled={busy}
              onClick={handlePreview}
              className="mt-auto w-full rounded-2xl bg-terracotta px-4 py-3 text-sm font-bold text-white hover:bg-terracotta-light disabled:opacity-50 transition-colors min-h-[48px]"
            >
              {busy ? "Verifying bill & safety..." : "Review & Checkout"}
            </button>
          ) : (
            <div className="mt-auto space-y-2.5 rounded-2xl border border-sage/30 bg-sage-soft/60 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-sage">
                <CheckCircle2 className="h-4 w-4" />
                Final Order Confirmation
              </div>
              <div className="text-[11px] text-charcoal/90 space-y-0.5">
                <p><strong>Deliver to:</strong> {preview.delivery_address}</p>
                {preview.delivery_instruction && (
                  <p>
                    <strong>Note:</strong> {preview.delivery_instruction}
                    {preview.custom_instruction ? ` — ${preview.custom_instruction}` : ""}
                  </p>
                )}
                <p>
                  <strong>Cutlery:</strong> {preview.cutlery_needed ? "Yes" : "No"}
                  {preview.napkins_needed ? " • Napkins" : ""}
                  {preview.contactless ? " • Contactless" : ""}
                </p>
                <p>
                  <strong>Payment:</strong>{" "}
                  {preview.payment_method === "upi_demo"
                    ? "UPI (Demo / Pay later)"
                    : "Cash on Delivery"}
                </p>
              </div>
              <p className="text-[11px] text-sage font-medium flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                Diet OK • Allergens OK • Server confirmed open
              </p>

              {preview.requires_high_value_confirm && (
                <label className="flex items-start gap-2 rounded-xl bg-amber-soft p-2.5 text-xs text-charcoal cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hvAcknowledged}
                    onChange={(e) => setHvAcknowledged(e.target.checked)}
                    className="mt-0.5 accent-burgundy"
                  />
                  <span>
                    I confirm placing this high-value order of <strong>₹{preview.total}</strong>{" "}
                    (≥ ₹{preview.high_value_threshold}).
                  </span>
                </label>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handlePlaceOrder}
                className="w-full rounded-2xl bg-burgundy px-4 py-3 text-sm font-bold text-white hover:bg-burgundy-dark disabled:opacity-50 transition-colors min-h-[46px]"
              >
                {busy ? "Confirming order..." : `Confirm & Place • ₹${preview.total}`}
              </button>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="w-full rounded-xl py-1 text-xs font-medium text-muted hover:text-charcoal"
              >
                Edit items or preferences
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
