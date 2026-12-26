"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Send,
  ShoppingBag,
  Wrench,
  X,
} from "lucide-react";
import type { DishDTO } from "@/lib/services/catalog.service";
import type { GenieReplyPayload, GenieToolTrace } from "@/lib/services/genie.service";
import type { OrderPreviewDTO } from "@/lib/services/orders.service";
import { useApp } from "./AppProvider";
import { TwiggyBuddyMascot } from "./TwiggyBuddyMascot";
import { FoodImage } from "./FoodImage";

const SUGGESTED_PROMPTS = [
  "Find something under ₹200",
  "I'm craving something spicy",
  "Suggest vegetarian food",
  "Help me choose dinner",
  "Find food for my family",
  "Track my order",
];

interface BuddyMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  tool_calls?: GenieToolTrace[];
  dishes?: DishDTO[];
  preview?: OrderPreviewDTO | null;
  requires_confirmation?: boolean;
  requires_high_value_confirm?: boolean;
}

function renderBold(text: string) {
  return text.split("\n").map((line, i) => (
    <p key={i} className={i > 0 ? "mt-1" : ""}>
      {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={j} className="font-semibold text-charcoal">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <span key={j}>{part}</span>
        )
      )}
    </p>
  ));
}

export function TwiggyBuddy() {
  const pathname = usePathname();
  const { cart, openDishExplorer, addToCartClient, refreshCart, openCartDrawer, notify } = useApp();
  const [open, setOpen] = useState(false);
  const [showBubble, setShowBubble] = useState(true);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<BuddyMsg[]>([
    {
      id: "buddy_welcome",
      role: "assistant",
      content:
        "Heyyy! I'm Twiggy! 🍓\n\nWhat are you craving today? I'm here to help you find something delicious!",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [showTools, setShowTools] = useState<Record<string, boolean>>({});
  const [hvCheck, setHvCheck] = useState<Record<string, boolean>>({});
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open, sending]);

  // Hide on the dedicated full Genie split-screen page so nothing feels duplicated
  if (pathname.startsWith("/genie")) return null;

  const hasCartItems = Boolean(cart && cart.item_count > 0);
  const bottomOffsetClass = hasCartItems
    ? "bottom-[138px] lg:bottom-[86px]"
    : "bottom-[76px] lg:bottom-6";

  const send = async (
    text: string,
    opts: { confirmOrderId?: string; confirmHighValue?: boolean } = {}
  ) => {
    const trimmed = text.trim();
    if (!trimmed && !opts.confirmOrderId) return;
    setSending(true);
    setInput("");

    if (!opts.confirmOrderId) {
      setMessages((prev) => [
        ...prev,
        { id: `bu_${Date.now()}`, role: "user", content: trimmed },
      ]);
    }

    try {
      const res = await fetch("/api/genie", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed || "Confirm and place order",
          conversation_id: conversationId,
          confirm_order_id: opts.confirmOrderId,
          confirm_high_value: opts.confirmHighValue,
        }),
      });
      const data = (await res.json()) as GenieReplyPayload & { error?: string };
      if (!res.ok) {
        notify(data.error || "Twiggy couldn't process that right now.", "error");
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
        },
      ]);
    } catch {
      notify("Network issue chatting with Twiggy.", "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={`fixed right-4 z-40 flex flex-col items-end gap-2 ${bottomOffsetClass}`}>
      {/* Chat Pop-up Window */}
      {open && (
        <section
          role="dialog"
          aria-label="Twiggy AI Buddy"
          className="twiggy-pop flex flex-col w-[min(92vw,375px)] h-[min(74vh,540px)] rounded-3xl border border-sand-border bg-ivory shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 bg-peach px-4 py-3 border-b border-sand-border/70">
            <div className="flex items-center gap-2.5">
              <div className="rounded-2xl bg-ivory p-0.5 shadow-sm">
                <TwiggyBuddyMascot size={38} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-burgundy leading-tight">
                  Twiggy Buddy
                </h2>
                <p className="text-[11px] text-muted">AI helper • Live MCP tools</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Link
                href="/genie"
                onClick={() => setOpen(false)}
                title="Open full Genie AI studio"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-muted hover:bg-ivory hover:text-burgundy"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                aria-label="Close Twiggy buddy"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-muted hover:bg-ivory hover:text-burgundy"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-cream/60">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed space-y-2 ${
                    m.role === "user"
                      ? "rounded-br-sm bg-burgundy text-white"
                      : "rounded-bl-sm bg-ivory border border-sand-border/70 text-charcoal shadow-sm"
                  }`}
                >
                  {m.role === "user" ? m.content : renderBold(m.content)}

                  {m.tool_calls && m.tool_calls.length > 0 && (
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setShowTools((prev) => ({ ...prev, [m.id]: !prev[m.id] }))
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-[10px] font-semibold text-muted"
                      >
                        <Wrench className="h-2.5 w-2.5" />
                        {m.tool_calls.length} tool{m.tool_calls.length === 1 ? "" : "s"}
                        {showTools[m.id] ? (
                          <ChevronUp className="h-2.5 w-2.5" />
                        ) : (
                          <ChevronDown className="h-2.5 w-2.5" />
                        )}
                      </button>
                      {showTools[m.id] && (
                        <div className="mt-1.5 space-y-1 rounded-lg bg-cream p-2 text-[10px]">
                          {m.tool_calls.map((tc, i) => (
                            <div key={i} className="flex justify-between gap-2">
                              <span className="font-bold text-burgundy">{tc.tool}</span>
                              <span className="text-muted uppercase">{tc.status}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {m.dishes && m.dishes.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {m.dishes.slice(0, 3).map((d) => (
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
                          className="flex items-center gap-2 rounded-xl bg-cream border border-sand-border/70 p-1.5 cursor-pointer hover:border-terracotta"
                        >
                          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-peach">
                            <FoodImage
                              src={d.image_url}
                              alt={d.name}
                              cuisine={d.restaurant_cuisine}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-bold text-charcoal truncate">{d.name}</div>
                            <div className="text-[10px] text-muted truncate">
                              {d.restaurant_name || d.restaurant_id} • ₹{d.price}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              addToCartClient(d.id, 1, false);
                            }}
                            className="shrink-0 rounded-lg bg-burgundy px-2 py-1 text-[10px] font-bold text-white"
                          >
                            + Add
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {m.preview && m.requires_confirmation && (
                    <div className="rounded-xl bg-sage-soft p-2.5 space-y-2 border border-sage/25">
                      <div className="flex items-center gap-1 font-bold text-sage">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Ready: ₹{m.preview.total} ({m.preview.confirmation_id.slice(0, 10)})
                      </div>
                      {m.requires_high_value_confirm && (
                        <label className="flex items-start gap-1.5 rounded-lg bg-amber-soft p-2 text-[10px] text-charcoal cursor-pointer">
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
                          <span>Confirm high-value order ≥ ₹{m.preview.high_value_threshold}</span>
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
                          send("Confirm order", {
                            confirmOrderId: m.preview!.confirmation_id,
                            confirmHighValue: Boolean(hvCheck[m.preview!.confirmation_id]),
                          })
                        }
                        className="w-full rounded-lg bg-burgundy py-2 text-[11px] font-bold text-white disabled:opacity-45"
                      >
                        Confirm &amp; Place • ₹{m.preview.total}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Suggested prompt chips on initial greeting */}
            {messages.length === 1 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SUGGESTED_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => send(p)}
                    className="rounded-full bg-ivory border border-sand-border px-3 py-1.5 text-[11px] font-medium text-burgundy hover:bg-peach transition-colors"
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}

            {sending && (
              <p className="text-[11px] text-muted animate-pulse pl-1">
                Twiggy is checking safe menus...
              </p>
            )}
            <div ref={endRef} />
          </div>

          {/* Live Cart mini-bar inside buddy */}
          {cart && cart.item_count > 0 && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                openCartDrawer();
              }}
              className="flex items-center justify-between bg-burgundy-soft px-3.5 py-2 text-[11px] font-semibold text-burgundy border-t border-sand-border/60"
            >
              <span className="inline-flex items-center gap-1.5">
                <ShoppingBag className="h-3.5 w-3.5" />
                {cart.item_count} item{cart.item_count === 1 ? "" : "s"} in cart
              </span>
              <span>₹{cart.subtotal} • Checkout →</span>
            </button>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-center gap-2 border-t border-sand-border bg-ivory p-2.5"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Twiggy anything..."
              aria-label="Message Twiggy Buddy"
              className="flex-1 rounded-xl border border-sand-border bg-cream px-3 py-2 text-xs text-charcoal min-h-[38px]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send to Twiggy"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-burgundy text-white disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </section>
      )}

      {/* Floating welcome bubble + mascot button */}
      <div className="flex items-center gap-2">
        {!open && showBubble && (
          <div className="hidden sm:flex items-center gap-2 rounded-2xl bg-ivory border border-sand-border px-3 py-2 text-xs font-medium text-charcoal shadow-lg twiggy-fade-in">
            <span>Heyyy! Craving something tasty? 🍓</span>
            <button
              type="button"
              aria-label="Dismiss greeting"
              onClick={() => setShowBubble(false)}
              className="text-muted hover:text-charcoal"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            setOpen((v) => !v);
            setShowBubble(false);
          }}
          aria-label={open ? "Close Twiggy AI Buddy" : "Open Twiggy AI Buddy"}
          className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-ivory border-2 border-terracotta/35 shadow-xl hover:scale-105 transition-transform twiggy-bob"
        >
          <TwiggyBuddyMascot size={46} />
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-burgundy text-[9px] font-bold text-white shadow">
            AI
          </span>
        </button>
      </div>
    </div>
  );
}
