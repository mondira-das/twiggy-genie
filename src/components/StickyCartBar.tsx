"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { ChevronRight, ShoppingBag } from "lucide-react";
import { useApp } from "./AppProvider";

/**
 * Persistent sticky bottom cart bar shown whenever the cart has at least 1 item.
 * Positioned above the mobile bottom navigation so it never overlaps nav buttons.
 */
export function StickyCartBar() {
  const pathname = usePathname();
  const { cart, openCartDrawer } = useApp();

  if (!cart || cart.item_count <= 0) return null;
  // On the full /genie split-screen page the live cart is already persistently docked on desktop
  if (pathname.startsWith("/genie")) return null;

  return (
    <div className="fixed inset-x-0 bottom-[66px] z-30 px-3 sm:px-6 lg:bottom-5 lg:pl-[264px] pointer-events-none twiggy-slide-up">
      <div className="max-w-xl mx-auto pointer-events-auto">
        <button
          type="button"
          onClick={openCartDrawer}
          className="w-full flex items-center justify-between gap-3 rounded-2xl bg-burgundy px-4 py-3 text-white shadow-2xl hover:bg-burgundy-dark transition-colors min-h-[54px]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <ShoppingBag className="h-4 w-4" />
            </span>
            <div className="text-left min-w-0">
              <div className="text-sm font-bold leading-tight">
                {cart.item_count} {cart.item_count === 1 ? "Item" : "Items"} | ₹{cart.subtotal}
              </div>
              {cart.restaurant_name && (
                <div className="text-[11px] text-white/80 truncate">
                  {cart.restaurant_name}
                </div>
              )}
            </div>
          </div>

          <span className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-terracotta px-3.5 py-2 text-xs font-bold text-white shadow-sm">
            View Cart <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </button>
      </div>
    </div>
  );
}
