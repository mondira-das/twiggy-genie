"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Bell, Package, RotateCcw } from "lucide-react";
import type { OrderDTO } from "@/lib/services/orders.service";
import { useApp } from "@/components/AppProvider";
import { OrderSkeleton } from "@/components/TwiggyLoader";

interface NotifItem {
  id: string;
  order_id: string | null;
  title: string;
  message: string;
  created_at: string;
}

export default function OrdersPage() {
  const { refreshCart, notify } = useApp();
  const router = useRouter();
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [notifications, setNotifications] = useState<NotifItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/orders", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { orders: OrderDTO[]; notifications: NotifItem[] }) => {
        setOrders(d.orders || []);
        setNotifications(d.notifications || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleReorder = async (orderId: string) => {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reorder", order_id: orderId }),
    });
    if (res.ok) {
      await refreshCart();
      notify("Order added back to your cart!", "success");
      router.push("/genie");
    } else {
      const d = (await res.json()) as { error?: string };
      notify(d.error || "Could not reorder.", "error");
    }
  };

  return (
    <div className="space-y-6 twiggy-fade-in">
      <div>
        <h1 className="text-3xl font-bold text-charcoal" style={{ fontFamily: "var(--font-display)" }}>
          My Orders
        </h1>
        <p className="text-sm text-muted">Track active meals live or quickly reorder favourites.</p>
      </div>

      {loading ? (
        <div className="space-y-4">
          <OrderSkeleton />
          <OrderSkeleton />
        </div>
      ) : orders.length === 0 ? (
        <div className="twiggy-card p-10 text-center space-y-3">
          <Package className="mx-auto h-10 w-10 text-muted" />
          <p className="font-semibold text-charcoal">No orders placed yet</p>
          <p className="text-xs text-muted">Ask Genie AI to help you find your first delicious meal!</p>
          <Link
            href="/genie"
            className="inline-flex rounded-2xl bg-burgundy px-5 py-2.5 text-sm font-semibold text-white min-h-[44px] items-center"
          >
            Ask Genie AI
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
          <div className="space-y-4">
            {orders.map((ord) => (
              <div key={ord.id} className="twiggy-card p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-charcoal">{ord.restaurant_name}</h2>
                    <p className="text-xs text-muted">
                      Order {ord.id} • {new Date(ord.placed_at).toLocaleString("en-IN")}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      ord.status === "DELIVERED"
                        ? "bg-sage-soft text-sage"
                        : ord.status === "CANCELLED"
                        ? "bg-sand text-muted"
                        : "bg-terracotta-soft text-terracotta"
                    }`}
                  >
                    {ord.status.replaceAll("_", " ")}
                  </span>
                </div>

                <p className="text-sm text-charcoal/85">
                  {ord.items.map((i) => `${i.quantity}× ${i.dish_name}`).join(" • ")}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sand-border pt-3">
                  <div className="text-sm font-bold text-burgundy">₹{ord.total}</div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleReorder(ord.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sand px-3.5 py-2 text-xs font-semibold text-charcoal hover:bg-terracotta-soft hover:text-terracotta min-h-[40px]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Reorder
                    </button>
                    <Link
                      href={`/orders/${ord.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-burgundy px-4 py-2 text-xs font-semibold text-white hover:bg-burgundy-dark min-h-[40px]"
                    >
                      Track Live <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="twiggy-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-charcoal flex items-center gap-2">
              <Bell className="h-4 w-4 text-terracotta" />
              Status Notifications
            </h3>
            {notifications.length === 0 ? (
              <p className="text-xs text-muted">Order status updates will appear here.</p>
            ) : (
              <ul className="space-y-2.5">
                {notifications.slice(0, 8).map((n) => (
                  <li key={n.id} className="rounded-xl bg-cream p-3 text-xs space-y-0.5">
                    <div className="font-semibold text-charcoal">{n.title}</div>
                    <p className="text-muted">{n.message}</p>
                    <p className="text-[10px] text-muted/75">
                      {new Date(n.created_at).toLocaleString("en-IN")}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
