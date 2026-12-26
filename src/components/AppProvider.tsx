"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { PublicUser } from "@/lib/services/auth.service";
import type { CartDTO } from "@/lib/services/orders.service";

interface ToastItem {
  id: number;
  message: string;
  tone: "success" | "error" | "info";
}

interface AppContextValue {
  user: PublicUser | null;
  selectedCity: string;
  setSelectedCity: (city: string)=> void;
  cart: CartDTO | null;
  loadingUser: boolean;
  selectedDishId: string | null;
  cartDrawerOpen: boolean;
  openDishExplorer: (dishId: string) => void;
  closeDishExplorer: () => void;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  refreshUser: () => Promise<void>;
  refreshCart: () => Promise<void>;
  addToCartClient: (
    dishId: string,
    quantity?: number,
    replaceCart?: boolean
  ) => Promise<{ ok: boolean; error?: string; code?: string }>;
  updateCartQty: (dishId: string, quantity: number) => Promise<void>;
  clearCartClient: () => Promise<void>;
  notify: (message: string, tone?: ToastItem["tone"]) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [selectedCity, setSelectedCity] = useState("");
  const [cart, setCart] = useState<CartDTO | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [selectedDishId, setSelectedDishId] = useState<string | null>(null);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string, tone: ToastItem["tone"] = "info") => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { user: PublicUser };
        setUser(data.user);
      }
    } finally {
      setLoadingUser(false);
    }
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { cart: CartDTO };
        setCart(data.cart);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  useEffect(() => {
    refreshUser();
    refreshCart();
  }, [refreshUser, refreshCart]);

  const addToCartClient = useCallback(
    async (dishId: string, quantity = 1, replaceCart = false) => {
      try {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dish_id: dishId,
            quantity,
            replace_cart: replaceCart,
          }),
        });
        const data = (await res.json()) as { cart?: CartDTO; error?: string; code?: string };
        if (!res.ok) {
          if (data.code !== "DIFFERENT_RESTAURANT") {
            notify(data.error || "Could not add dish to cart.", "error");
          }
          return { ok: false, error: data.error, code: data.code };
        }
        if (data.cart) setCart(data.cart);
        notify("Added to your cart!", "success");
        return { ok: true };
      } catch {
        notify("Network error while adding to cart.", "error");
        return { ok: false, error: "Network error" };
      }
    },
    [notify]
  );

  const updateCartQty = useCallback(
    async (dishId: string, quantity: number) => {
      try {
        const res = await fetch("/api/cart", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dish_id: dishId, quantity }),
        });
        if (res.ok) {
          const data = (await res.json()) as { cart: CartDTO };
          setCart(data.cart);
        }
      } catch {
        notify("Failed to update quantity.", "error");
      }
    },
    [notify]
  );

  const clearCartClient = useCallback(async () => {
    const res = await fetch("/api/cart", { method: "DELETE" });
    if (res.ok) {
      const data = (await res.json()) as { cart: CartDTO };
      setCart(data.cart);
      notify("Cart cleared.", "info");
    }
  }, [notify]);

  return (
    <AppContext.Provider
      value={{
        user,
        selectedCity,
        setSelectedCity,
        cart,
        loadingUser,
        selectedDishId,
        cartDrawerOpen,
        openDishExplorer: (id) => setSelectedDishId(id),
        closeDishExplorer: () => setSelectedDishId(null),
        openCartDrawer: () => setCartDrawerOpen(true),
        closeCartDrawer: () => setCartDrawerOpen(false),
        refreshUser,
        refreshCart,
        addToCartClient,
        updateCartQty,
        clearCartClient,
        notify,
      }}
    >
      {children}
      {/* Accessible live toast region */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed top-4 right-4 z-[90] flex flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto twiggy-fade-in max-w-sm rounded-2xl px-4 py-3 text-sm font-medium shadow-xl ${
              t.tone === "success"
                ? "bg-sage text-white"
                : t.tone === "error"
                ? "bg-burgundy text-white"
                : "border border-sand-border bg-ivory text-charcoal"
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
