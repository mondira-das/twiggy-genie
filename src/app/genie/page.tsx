"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Send,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import type { DishDTO } from "@/lib/services/catalog.service";
import type { OrderPreviewDTO } from "@/lib/services/orders.service";
import type { GenieReplyPayload, GenieToolTrace } from "@/lib/services/genie.service";
import { useApp } from "@/components/AppProvider";
import { CartPanel } from "@/components/CartPanel";
import { TwiggyBuddyMascot } from "@/components/TwiggyBuddyMascot";
import { FoodImage } from "@/components/FoodImage";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  tool_calls?: GenieToolTrace[];
  dishes?: DishDTO[];
  preview?: OrderPreviewDTO | null;
  requires_confirmation?: boolean;
  requires_high_value_confirm?: boolean;
  ignored_injection?: boolean;
  quick_replies?: string[];
}

function renderSimpleBold(text: string) {
  return text.split("\n").map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={i} className={i > 0 ? "mt-1.5" : ""}>
        {parts.map((part, j) =>
          part.startsWith("**") && part.endsWith("**") ? (
            <strong key={j} className="font-semibold text-charcoal">
              {part.slice(2, -2)}
            </strong>
          ) : (
            <span key={j}>{part}</span>
          )
        )}
      </p>
    );
  });
}

function GenieContent() {
  const sp = useSearchParams();
  const router = useRouter();
  const { user, cart, selectedCity, openDishExplorer, addToCartClient, refreshCart, notify } = useApp();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hey there! I'm **Genie**, your friendly Twiggy food assistant. Tell me your craving, spice level, budget, or dietary needs — I'll check menus, explain nutrition, manage your cart, and always ask before placing an order.",
      quick_replies: [
        "Something spicy under ₹300",
        "Light Jain lunch",
        "Dessert under ₹150",
        "Order 10 paneer biryanis",
      ],
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [expandedTools, setExpandedTools] = useState<Record<string, boolean>>({});
  const [hvCheck, setHvCheck] = useState<Record<string, boolean>>({});
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const preloadedDishRef = useRef<string | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const sendMessage = async (
    text: string,
    opts: { dishIdContext?: string; confirmOrderId?: string; confirmHighValue?: boolean } = {}
  ) => {
    const trimmed = text.trim();
    if (!trimmed && !opts.confirmOrderId) return;
    setSending(true);
    setInput("");

    if (!opts.confirmOrderId) {
      setMessages((prev) => [
        ...prev,
        { id: `u_${Date.now()}`, role: "user", content: trimmed },
      ]);
    }

    try {
      const res = await fetch("/api/genie", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed || "Confirm and place order",
          selected_city: selectedCity,
          conversation_id: conversationId,
          dish_id_context: opts.dishIdContext,
          confirm_order_id: opts.confirmOrderId,
          confirm_high_value: opts.confirmHighValue,
        }),
      });
      const data = (await res.json()) as GenieReplyPayload & { error?: string };
      if (!res.ok) {
        notify(data.error || "Genie hit a snag.", "error");
        return;
      }
      setConversationId(data.conversation_id);
      await refreshCart();
      setMessages((prev) => [
        ...prev,
        {
          id: data.message_id,
          role: "assistant",
          content: data.reply,
          tool_calls: data.tool_calls,
          dishes: data.dishes,
          preview: data.preview,
          requires_confirmation: data.requires_confirmation,
          requires_high_value_confirm: data.requires_high_value_confirm,
          ignored_injection: data.ignored_injection,
          quick_replies: data.quick_replies,
        },
      ]);
    } catch {
      notify("Network error talking to Genie.", "error");
    } finally {
      setSending(false);
    }
  };

  // Pre-load when arriving from Dish Explorer's "Ask Genie about this dish"
  useEffect(() => {
    const dishParam = sp.get("dish");
    if (dishParam && preloadedDishRef.current !== dishParam) {
      preloadedDishRef.current = dishParam;
      sendMessage(`Tell me about nutrition, ingredients, and spice level for ${dishParam}`, {
        dishIdContext: dishParam,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp]);

  return (
    <div className="space-y-4 twiggy-fade-in">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-peach p-1.5 shadow-sm twiggy-bob shrink-0">
            <TwiggyBuddyMascot size={46} />
          </div>
          <div>
            <h1
              className="text-2xl sm:text-3xl font-bold text-charcoal flex items-center gap-2"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Genie AI Assistant
            </h1>
            <p className="text-xs sm:text-sm text-muted">
              Safe for {user?.diet?.toUpperCase() || "VEG"}
              {user?.allergens?.length ? ` • avoiding ${user.allergens.join(", ")}` : ""} • Powered by real MCP tools
            </p>
          </div>
        </div>

        {/* Mobile cart toggle */}
        <button
          type="button"
          onClick={() => setMobileCartOpen(true)}
          className="lg:hidden inline-flex items-center gap-1.5 rounded-2xl bg-burgundy px-4 py-2.5 text-xs font-semibold text-white min-h-[42px]"
        >
          <ShoppingBag className="h-4 w-4" />
          Cart ({cart?.item_count ?? 0})
        </button>
      </div>

      {/* Established split layout: Conversation left, Persistent live cart panel right */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5 items-start">
        <div className="twiggy-card flex flex-col h-[calc(100vh-220px)] min-h-[520px] max-h-[780px] overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[90%] sm:max-w-[82%] space-y-2.5 ${
                    m.role === "user"
                      ? "rounded-3xl rounded-br-md bg-burgundy px-4 py-3 text-sm text-white"
                      : "rounded-3xl rounded-bl-md border border-sand-border bg-white px-4 py-3.5 text-sm text-charcoal"
                  }`}
                >
                  {m.role === "user" ? (
                    <p>{m.content}</p>
                  ) : (
                    <div className="leading-relaxed">{renderSimpleBold(m.content)}</div>
                  )}

                  {m.ignored_injection && (
                    <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-soft px-2.5 py-1.5 text-[11px] font-semibold text-amber">
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                      Untrusted directive text in restaurant data was safely ignored.
                    </div>
                  )}

                  {/* Collapsible MCP Tool Activity */}
                  {m.tool_calls && m.tool_calls.length > 0 && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedTools((prev) => ({ ...prev, [m.id]: !prev[m.id] }))
                        }
                        className="inline-flex items-center gap-1.5 rounded-full bg-sand px-2.5 py-1 text-[11px] font-semibold text-muted hover:text-charcoal"
                      >
                        <Wrench className="h-3 w-3" />
                        {m.tool_calls.length} MCP tool call{m.tool_calls.length === 1 ? "" : "s"}
                        {expandedTools[m.id] ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )}
                      </button>
                      {expandedTools[m.id] && (
                        <div className="mt-2 space-y-1.5 rounded-xl bg-cream p-2.5 text-[11px]">
                          {m.tool_calls.map((tc, i) => (
                            <div key={i} className="flex items-start justify-between gap-2">
                              <div>
                                <span className="font-bold text-burgundy">{tc.tool}</span>
                                <span className="ml-1.5 text-muted">
                                  {JSON.stringify(tc.args)}
                                </span>
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                  tc.status === "ok"
                                    ? "bg-sage-soft text-sage"
                                    : "bg-burgundy-soft text-burgundy"
                                }`}
                              >
                                {tc.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Compact Interactive Dish Recommendation Cards */}
                  {m.dishes && m.dishes.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {m.dishes.slice(0, 4).map((d) => (
                        <div
                          key={d.id}
                          onClick={() => openDishExplorer(d.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              openDishExplorer(d.id);
                            }
                          }}
                          className="flex items-center gap-2.5 rounded-2xl border border-sand-border bg-cream p-2 text-left hover:border-terracotta transition-colors cursor-pointer"
                        >
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-peach">
                            <FoodImage
                              src={d.image_url}
                              alt={d.name}
                              cuisine={d.restaurant_cuisine}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-charcoal truncate">{d.name}</div>
                            <div className="text-[10px] text-burgundy font-medium truncate">
                              {d.restaurant_name || d.restaurant_id}
                            </div>
                            <div className="text-[11px] font-bold text-charcoal">
                              ₹{d.price} <span className="text-[10px] font-normal text-muted">• ★ {d.rating.toFixed(1)}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              addToCartClient(d.id, 1, false);
                            }}
                            className="shrink-0 rounded-xl bg-burgundy px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-terracotta transition-colors"
                          >
                            + Add
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Explicit Order Confirmation Card */}
                  {m.preview && m.requires_confirmation && (
                    <div className="rounded-2xl border border-sage/30 bg-sage-soft/60 p-3.5 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-sage">
                        <CheckCircle2 className="h-4 w-4" />
                        Preview ready • Confirmation ID: {m.preview.confirmation_id}
                      </div>
                      <p className="text-xs text-charcoal">
                        <strong>{m.preview.restaurant_name}</strong> — Total{" "}
                        <strong>₹{m.preview.total}</strong> • ETA ~{m.preview.eta_minutes} min
                      </p>
                      {m.requires_high_value_confirm && (
                        <label className="flex items-start gap-2 rounded-xl bg-amber-soft p-2.5 text-xs text-charcoal cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(hvCheck[m.preview.confirmation_id])}
                            onChange={(e) =>
                              setHvCheck((prev) => ({
                                ...prev,
                                [m.preview!.confirmation_id]: e.target.checked,
                              }))
                            }
                            className="mt-0.5 accent-burgundy"
                          />
                          <span>
                            I explicitly approve this high-value order of ₹{m.preview.total} (≥ ₹
                            {m.preview.high_value_threshold}).
                          </span>
                        </label>
                      )}
                      <button
                        type="button"
                        disabled={
                          sending ||
                          (Boolean(m.requires_high_value_confirm) &&
                            !hvCheck[m.preview.confirmation_id])
                        }
                        onClick={() =>
                          sendMessage("Confirm and place order", {
                            confirmOrderId: m.preview!.confirmation_id,
                            confirmHighValue: Boolean(hvCheck[m.preview!.confirmation_id]),
                          })
                        }
                        className="w-full rounded-xl bg-burgundy px-4 py-2.5 text-xs font-semibold text-white hover:bg-burgundy-dark disabled:opacity-45 min-h-[42px]"
                      >
                        Confirm &amp; Place Order • ₹{m.preview.total}
                      </button>
                    </div>
                  )}

                  {/* Quick Replies */}
                  {m.quick_replies && m.quick_replies.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {m.quick_replies.map((qr) => (
                        <button
                          key={qr}
                          type="button"
                          disabled={sending}
                          onClick={() => sendMessage(qr)}
                          className="rounded-full bg-terracotta-soft px-3 py-1.5 text-[11px] font-semibold text-terracotta hover:bg-terracotta hover:text-white transition-colors"
                        >
                          {qr}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-sand-border bg-white px-4 py-3 text-xs font-medium text-muted animate-pulse">
                  Genie is checking safe menus &amp; tools...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="border-t border-sand-border bg-ivory p-3 flex items-center gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Genie: 'something spicy under ₹300, no peanuts'..."
              aria-label="Message Genie AI"
              className="flex-1 rounded-2xl border border-sand-border bg-white px-4 py-3 text-sm text-charcoal min-h-[48px]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-burgundy text-white hover:bg-burgundy-dark disabled:opacity-45 shrink-0"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>

        {/* Desktop persistent live cart */}
        <div className="hidden lg:block sticky top-6 h-[calc(100vh-220px)] min-h-[520px] max-h-[780px]">
          <CartPanel onOrderPlaced={(id) => router.push(`/orders/${id}`)} />
        </div>
      </div>

      {/* Mobile expandable cart drawer */}
      {mobileCartOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-charcoal/45 lg:hidden"
          onClick={() => setMobileCartOpen(false)}
        >
          <div
            className="w-full max-h-[85vh] overflow-y-auto rounded-t-3xl bg-ivory p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-sand"
                aria-label="Close cart"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <CartPanel
              compact
              onOrderPlaced={(id) => {
                setMobileCartOpen(false);
                router.push(`/orders/${id}`);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default function GeniePage() {
  return (
    <Suspense fallback={<div className="twiggy-skeleton h-[600px] w-full" />}>
      <GenieContent />
    </Suspense>
  );
}
