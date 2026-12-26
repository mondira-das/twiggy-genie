"use client";

import React, { useEffect, useState } from "react";
import { Coins, Copy, Gift, History, Ticket } from "lucide-react";
import type { CouponDTO, LedgerEntry, RewardTier } from "@/lib/services/rewards.service";
import { useApp } from "@/components/AppProvider";
import { TwiggyLoader } from "@/components/TwiggyLoader";

interface WalletPayload {
  balance: { available: number; totalEarned: number; totalRedeemed: number };
  ledger: LedgerEntry[];
  tiers: RewardTier[];
  coupons: CouponDTO[];
  redemptions: Array<{
    id: string;
    tier_name: string;
    coins_spent: number;
    discount_rupees: number;
    coupon_code: string;
    expires_at: string;
    used_at: string | null;
    created_at: string;
  }>;
}

export default function RewardsPage() {
  const { notify } = useApp();
  const [wallet, setWallet] = useState<WalletPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    fetch("/api/rewards", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: WalletPayload) => setWallet(d))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleRedeem = async (tier: RewardTier) => {
    setRedeemingId(tier.id);
    try {
      // Unique idempotency key per intentional click prevents accidental double redemption
      const idempotencyKey = `rdm_${tier.id}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const res = await fetch("/api/rewards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tier_id: tier.id,
          idempotency_key: idempotencyKey,
        }),
      });
      const d = (await res.json()) as { coupon?: CouponDTO; error?: string };
      if (!res.ok) {
        notify(d.error || "Could not redeem offer.", "error");
        return;
      }
      notify(`Redeemed! Your coupon code is ${d.coupon?.code}`, "success");
      load();
    } finally {
      setRedeemingId(null);
    }
  };

  if (loading || !wallet) return <TwiggyLoader message="Opening your Twiggy Rewards wallet..." />;

  return (
    <div className="space-y-6 twiggy-fade-in">
      <div>
        <h1 className="text-3xl font-bold text-charcoal" style={{ fontFamily: "var(--font-display)" }}>
          Twiggy Rewards
        </h1>
        <p className="text-sm text-muted">
          All coin balances and redemptions are validated atomically on the server via an immutable ledger.
        </p>
      </div>

      {/* Balance cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="twiggy-card p-5 bg-burgundy text-white">
          <div className="text-xs font-medium text-white/80 flex items-center gap-1.5">
            <Coins className="h-4 w-4" /> Available Twiggy Coins
          </div>
          <div className="mt-2 text-4xl font-bold">{wallet.balance.available}</div>
        </div>
        <div className="twiggy-card p-5">
          <div className="text-xs font-medium text-muted">Total coins earned</div>
          <div className="mt-2 text-3xl font-bold text-sage">{wallet.balance.totalEarned}</div>
        </div>
        <div className="twiggy-card p-5">
          <div className="text-xs font-medium text-muted">Total coins redeemed</div>
          <div className="mt-2 text-3xl font-bold text-terracotta">{wallet.balance.totalRedeemed}</div>
        </div>
      </div>

      {/* Configurable Redemption Tiers */}
      <section className="space-y-3">
        <h2 className="text-xl font-bold text-charcoal flex items-center gap-2" style={{ fontFamily: "var(--font-display)" }}>
          <Gift className="h-5 w-5 text-terracotta" /> Available redemption offers
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {wallet.tiers.map((tier) => {
            const canAfford = wallet.balance.available >= tier.coins_required;
            return (
              <div key={tier.id} className="twiggy-card p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-full bg-amber-soft px-3 py-1 text-xs font-bold text-amber">
                    {tier.coins_required} coins
                  </span>
                  <span className="text-lg font-bold text-burgundy">₹{tier.discount_rupees} off</span>
                </div>
                <h3 className="font-bold text-charcoal">{tier.name}</h3>
                <p className="text-xs text-muted">{tier.description}</p>
                <p className="text-[11px] text-muted">
                  Min order ₹{tier.min_order_rupees} • Valid {tier.expiry_days} days after redemption
                </p>
                <button
                  type="button"
                  disabled={!canAfford || redeemingId === tier.id}
                  onClick={() => handleRedeem(tier)}
                  className="mt-auto w-full rounded-2xl bg-burgundy px-4 py-2.5 text-sm font-semibold text-white hover:bg-burgundy-dark disabled:opacity-45 min-h-[44px]"
                >
                  {redeemingId === tier.id
                    ? "Redeeming..."
                    : canAfford
                    ? `Redeem for ${tier.coins_required} Coins`
                    : `Need ${tier.coins_required - wallet.balance.available} more coins`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Active Coupons */}
      <section className="space-y-3">
        <h2 className="text-xl font-bold text-charcoal flex items-center gap-2" style={{ fontFamily: "var(--font-display)" }}>
          <Ticket className="h-5 w-5 text-burgundy" /> My Coupons ({wallet.coupons.length})
        </h2>
        {wallet.coupons.length === 0 ? (
          <div className="twiggy-card p-6 text-xs text-muted">
            Redeem a reward tier above or win a coupon on Play &amp; Win Wednesday!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {wallet.coupons.map((c) => (
              <div
                key={c.code}
                className={`twiggy-card p-4 flex items-center justify-between gap-3 ${
                  c.is_usable ? "" : "opacity-60"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold tracking-wider text-burgundy">{c.code}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        c.used_at
                          ? "bg-sand text-muted"
                          : c.is_expired
                          ? "bg-burgundy-soft text-burgundy"
                          : "bg-sage-soft text-sage"
                      }`}
                    >
                      {c.used_at ? "Used" : c.is_expired ? "Expired" : "Active"}
                    </span>
                  </div>
                  <p className="text-xs text-charcoal mt-0.5 truncate">{c.title}</p>
                  <p className="text-[11px] text-muted">
                    Min ₹{c.min_order} • Expires {new Date(c.expires_at).toLocaleString("en-IN")}
                  </p>
                </div>
                {c.is_usable && (
                  <button
                    type="button"
                    aria-label={`Copy coupon ${c.code}`}
                    onClick={() => {
                      navigator.clipboard?.writeText(c.code);
                      notify(`Copied ${c.code} — paste it in your Cart!`, "success");
                    }}
                    className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-terracotta-soft px-3 py-2 text-xs font-semibold text-terracotta min-h-[38px]"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Immutable Ledger History */}
      <section className="twiggy-card p-5 space-y-3">
        <h2 className="text-base font-bold text-charcoal flex items-center gap-2">
          <History className="h-4 w-4 text-muted" /> Transaction Ledger
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-sand-border text-muted">
                <th className="py-2 pr-4 font-semibold">Date</th>
                <th className="py-2 pr-4 font-semibold">Type</th>
                <th className="py-2 pr-4 font-semibold">Description</th>
                <th className="py-2 text-right font-semibold">Coins</th>
              </tr>
            </thead>
            <tbody>
              {wallet.ledger.map((tx) => (
                <tr key={tx.id} className="border-b border-sand-border/60 last:border-0">
                  <td className="py-2.5 pr-4 whitespace-nowrap text-muted">
                    {new Date(tx.created_at).toLocaleString("en-IN")}
                  </td>
                  <td className="py-2.5 pr-4 font-medium text-charcoal">{tx.tx_type}</td>
                  <td className="py-2.5 pr-4 text-muted">{tx.description}</td>
                  <td
                    className={`py-2.5 text-right font-bold ${
                      tx.delta >= 0 ? "text-sage" : "text-burgundy"
                    }`}
                  >
                    {tx.delta >= 0 ? `+${tx.delta}` : tx.delta}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
