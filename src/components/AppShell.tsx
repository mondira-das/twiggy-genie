"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Coins,
  Compass,
  Gift,
  Home,
  Menu,
  MessageSquareQuote,
  Package,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { TwiggyLogo } from "./TwiggyLogo";
import { DishDetailModal } from "./DishDetailModal";
import { StickyCartBar } from "./StickyCartBar";
import { CartDrawer } from "./CartDrawer";
import { TwiggyBuddy } from "./TwiggyBuddy";
import { ErrorBoundary } from "./ErrorBoundary";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/discover", label: "Discover Food", short: "Discover", icon: Compass },
  { href: "/genie", label: "Genie AI", short: "Genie", icon: Sparkles },
  { href: "/orders", label: "My Orders", short: "Orders", icon: Package },
  { href: "/play", label: "Play & Win", short: "Play", icon: Gift },
  { href: "/reviews", label: "Reviews", icon: MessageSquareQuote },
  { href: "/rewards", label: "Twiggy Rewards", short: "Rewards", icon: Coins },
  { href: "/profile", label: "My Profile", short: "Profile", icon: User },
];

const MOBILE_PRIMARY = NAV_ITEMS.slice(0, 4);
const MOBILE_MORE = NAV_ITEMS.slice(4);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, cart, openCartDrawer } = useApp();
  const [moreOpen, setMoreOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const bottomPad = cart && cart.item_count > 0 ? "pb-44 lg:pb-28" : "pb-28 lg:pb-12";

  return (
    <div className="min-h-screen bg-cream text-charcoal flex">
      {/* Desktop compact sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 border-r border-sand-border/70 bg-ivory/95 px-4 py-5 z-30">
        <Link href="/" className="mb-7 flex items-center px-2">
          <TwiggyLogo />
        </Link>

        <nav aria-label="Main navigation" className="flex-1 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors min-h-[44px] ${
                  active
                    ? "bg-burgundy text-white shadow-sm"
                    : "text-charcoal/85 hover:bg-peach/70 hover:text-burgundy"
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-4 space-y-2 border-t border-sand-border/70 pt-4">
          <button
            type="button"
            onClick={openCartDrawer}
            className="w-full flex items-center justify-between rounded-xl bg-peach px-3 py-2.5 text-xs font-bold text-burgundy hover:bg-burgundy hover:text-white transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="h-4 w-4" />
              Cart {cart ? `(${cart.item_count})` : ""}
            </span>
            <span>₹{cart?.subtotal ?? 0}</span>
          </button>
          {user && (
            <Link
              href="/profile"
              className="block rounded-xl px-3 py-2 text-xs text-muted hover:bg-sand/60 transition-colors"
            >
              <div className="font-semibold text-charcoal truncate">{user.name}</div>
              <div className="truncate">
                {user.city} • {user.diet}
                {user.allergens.length > 0 ? ` • no ${user.allergens.join(", ")}` : ""}
              </div>
            </Link>
          )}
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-60">
        {/* Mobile top header */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-sand-border/70 bg-ivory/95 px-4 py-3 backdrop-blur lg:hidden">
          <Link href="/" aria-label="Twiggy Home">
            <TwiggyLogo compact />
          </Link>
          <button
            type="button"
            onClick={openCartDrawer}
            className="inline-flex items-center gap-1.5 rounded-full bg-peach px-3.5 py-2 text-xs font-bold text-burgundy min-h-[38px]"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>{cart?.item_count ?? 0}</span>
          </button>
        </header>

        <main className={`flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7 ${bottomPad} max-w-7xl w-full mx-auto`}>
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-sand-border bg-ivory/98 backdrop-blur lg:hidden"
      >
        <div className="grid grid-cols-5">
          {MOBILE_PRIMARY.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium min-h-[58px] ${
                  active ? "text-burgundy" : "text-muted"
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? "stroke-[2.4]" : ""}`} />
                <span>{item.short || item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-label="More navigation options"
            className={`flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium min-h-[58px] ${
              MOBILE_MORE.some((m) => isActive(m.href)) ? "text-burgundy" : "text-muted"
            }`}
          >
            <Menu className="h-5 w-5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Mobile More Sheet */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-charcoal/40 lg:hidden" onClick={() => setMoreOpen(false)}>
          <div
            className="w-full rounded-t-3xl bg-ivory p-5 pb-8 shadow-2xl border-t border-sand-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="text-base font-semibold text-charcoal">Explore Twiggy</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-sand text-charcoal"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {MOBILE_MORE.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-sm font-medium min-h-[52px] ${
                      active
                        ? "border-burgundy bg-burgundy text-white"
                        : "border-sand-border bg-white text-charcoal"
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Persistent Sticky Bottom Cart Bar */}
      <StickyCartBar />

      {/* Slide-over Detailed Cart & Checkout Drawer */}
      <CartDrawer />

      {/* Cute Floating Twiggy AI Buddy */}
      <TwiggyBuddy />

      {/* Global Dish Detail Explorer Modal */}
      <DishDetailModal />
    </div>
  );
}
