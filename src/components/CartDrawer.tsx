"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { useApp } from "./AppProvider";
import { CartPanel } from "./CartPanel";

export function CartDrawer() {
  const { cartDrawerOpen, closeCartDrawer } = useApp();

  useEffect(() => {
    if (!cartDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCartDrawer();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cartDrawerOpen, closeCartDrawer]);

  if (!cartDrawerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-charcoal/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart and checkout"
      onClick={closeCartDrawer}
    >
      <div
        className="relative h-full w-full max-w-md bg-ivory p-4 shadow-2xl overflow-y-auto twiggy-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex justify-end">
          <button
            type="button"
            onClick={closeCartDrawer}
            aria-label="Close cart drawer"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-sand text-charcoal hover:bg-peach"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <CartPanel
          compact
          onOrderPlaced={() => {
            closeCartDrawer();
          }}
        />
      </div>
    </div>
  );
}
