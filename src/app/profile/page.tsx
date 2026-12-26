"use client";

import React, { useEffect, useState } from "react";
import { KeyRound, LogOut, Save, Shield, UserCheck } from "lucide-react";
import {
  ALLERGEN_LABELS,
  ALLERGENS,
  CITIES,
  DIETS,
  type Allergen,
  type Diet,
} from "@/lib/constants";
import type { RewardTier } from "@/lib/services/rewards.service";
import { useApp } from "@/components/AppProvider";

export default function ProfilePage() {
  const { user, refreshUser, refreshCart, notify } = useApp();
  const [name, setName] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [address, setAddress] = useState("");
  const [diet, setDiet] = useState<Diet>("veg");
  const [allergens, setAllergens] = useState<Allergen[]>([]);
  const [budget, setBudget] = useState("");
  const [spicePref, setSpicePref] = useState(3);
  const [saving, setSaving] = useState(false);

  // Auth form
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [regName, setRegName] = useState("");
  const [mintedToken, setMintedToken] = useState<string | null>(null);

  // Admin tier editor
  const [tiers, setTiers] = useState<RewardTier[]>([]);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setCity(user.city);
    setAddress(user.address);
    setDiet(user.diet);
    setAllergens(user.allergens);
    setBudget(user.budget ? String(user.budget) : "");
    setSpicePref(user.spice_pref);

    if (user.role === "admin") {
      fetch("/api/admin/reward-tiers", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { tiers: RewardTier[] } | null) => {
          if (d?.tiers) setTiers(d.tiers);
        });
    }
  }, [user]);

  const toggleAllergen = (a: Allergen) => {
    setAllergens((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/auth", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          city,
          address,
          diet,
          allergens,
          budget: budget ? Number(budget) : null,
          spice_pref: spicePref,
        }),
      });
      if (res.ok) {
        await refreshUser();
        await refreshCart();
        notify("Profile & safety preferences saved!", "success");
      } else {
        const d = (await res.json()) as { error?: string };
        notify(d.error || "Could not update profile.", "error");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload =
      authMode === "login"
        ? { action: "login", email, password }
        : { action: "register", email, password, name: regName, city, diet, allergens };
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = (await res.json()) as { error?: string };
    if (!res.ok) {
      notify(d.error || "Authentication failed.", "error");
      return;
    }
    await refreshUser();
    await refreshCart();
    setEmail("");
    setPassword("");
    notify(authMode === "login" ? "Signed in!" : "Account created!", "success");
  };

  const handleLogout = async () => {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    await refreshUser();
    await refreshCart();
    notify("Signed out (showing default demo profile).", "info");
  };

  const handleMintToken = async () => {
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mint_token", label: "profile-mcp-token" }),
    });
    const d = (await res.json()) as { token?: string };
    if (res.ok && d.token) {
      setMintedToken(d.token);
      notify("Minted a new Bearer token for API/MCP testing.", "success");
    }
  };

  const handleSaveTier = async (tier: RewardTier) => {
    const res = await fetch("/api/admin/reward-tiers", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tier),
    });
    if (res.ok) notify(`Updated reward tier '${tier.name}'`, "success");
    else notify("Failed to update tier.", "error");
  };

  return (
    <div className="space-y-6 twiggy-fade-in">
      <div>
        <h1 className="text-3xl font-bold text-charcoal" style={{ fontFamily: "var(--font-display)" }}>
          My Profile
        </h1>
        <p className="text-sm text-muted">
          Your diet and allergen preferences are strictly enforced across Discovery, Genie AI, Cart, and Orders.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
        <form onSubmit={handleSaveProfile} className="twiggy-card p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-charcoal flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-burgundy" />
              Preferences &amp; Food Safety
            </h2>
            {user?.role === "admin" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-burgundy text-white px-2.5 py-0.5 text-[10px] font-bold uppercase">
                <Shield className="h-3 w-3" /> Admin
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-xs font-medium text-muted space-y-1">
              <span>Full name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-sand-border bg-white px-3.5 py-2.5 text-sm text-charcoal min-h-[44px]"
              />
            </label>
            <label className="text-xs font-medium text-muted space-y-1">
              <span>City</span>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-sand-border bg-white px-3.5 py-2.5 text-sm text-charcoal min-h-[44px]"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-xs font-medium text-muted space-y-1">
            <span>Delivery address</span>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-sand-border bg-white px-3.5 py-2.5 text-sm text-charcoal min-h-[44px]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="text-xs font-medium text-muted space-y-1">
              <span>Dietary classification</span>
              <select
                value={diet}
                onChange={(e) => setDiet(e.target.value as Diet)}
                className="w-full rounded-xl border border-sand-border bg-white px-3.5 py-2.5 text-sm text-charcoal min-h-[44px]"
              >
                {DIETS.map((d) => (
                  <option key={d} value={d}>
                    {d === "veg" ? "Vegetarian" : d === "egg" ? "Eggetarian" : d === "jain" ? "Jain" : "Non-vegetarian"}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-muted space-y-1">
              <span>Default budget (₹)</span>
              <input
                type="number"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-xl border border-sand-border bg-white px-3.5 py-2.5 text-sm text-charcoal min-h-[44px]"
              />
            </label>
            <label className="text-xs font-medium text-muted space-y-1">
              <span>Preferred spice (0–5)</span>
              <input
                type="range"
                min={0}
                max={5}
                value={spicePref}
                onChange={(e) => setSpicePref(Number(e.target.value))}
                className="w-full accent-terracotta mt-3"
              />
              <span className="block text-[11px] text-charcoal font-semibold">{spicePref} / 5</span>
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-charcoal">
              Allergens to strictly block
            </span>
            <div className="flex flex-wrap gap-2">
              {ALLERGENS.map((a) => {
                const active = allergens.includes(a);
                return (
                  <button
                    key={a}
                    type="button"
                    onClick={() => toggleAllergen(a)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold min-h-[36px] ${
                      active
                        ? "border-burgundy bg-burgundy text-white"
                        : "border-sand-border bg-white text-charcoal hover:border-burgundy"
                    }`}
                  >
                    {ALLERGEN_LABELS[a]}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-2xl bg-burgundy px-6 py-3 text-sm font-semibold text-white hover:bg-burgundy-dark min-h-[48px]"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Preferences"}
          </button>
        </form>

        {/* Account & Bearer Token sidebar */}
        <div className="space-y-5">
          <div className="twiggy-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-charcoal">Account</h2>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-burgundy"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            </div>
            <p className="text-xs text-muted">
              Current session: <strong className="text-charcoal">{user?.email}</strong>
            </p>
            <p className="rounded-xl bg-cream p-2.5 text-[11px] text-muted">
              Seeded demo credentials:<br />
              User: <code>maya@twiggygenie.local</code> / <code>twiggy1234</code><br />
              Admin: <code>admin@twiggygenie.local</code> / <code>admin1234</code>
            </p>

            <div className="flex rounded-xl bg-sand p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setAuthMode("login")}
                className={`flex-1 rounded-lg py-1.5 ${authMode === "login" ? "bg-white text-burgundy shadow-sm" : "text-muted"}`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => setAuthMode("register")}
                className={`flex-1 rounded-lg py-1.5 ${authMode === "register" ? "bg-white text-burgundy shadow-sm" : "text-muted"}`}
              >
                Register
              </button>
            </div>

            <form onSubmit={handleAuth} className="space-y-2.5">
              {authMode === "register" && (
                <input
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-xl border border-sand-border bg-white px-3 py-2 text-sm"
                />
              )}
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full rounded-xl border border-sand-border bg-white px-3 py-2 text-sm"
              />
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full rounded-xl border border-sand-border bg-white px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-terracotta px-4 py-2.5 text-sm font-semibold text-white hover:bg-terracotta-light min-h-[44px]"
              >
                {authMode === "login" ? "Sign in" : "Create Account"}
              </button>
            </form>
          </div>

          <div className="twiggy-card p-5 space-y-3">
            <h2 className="text-sm font-bold text-charcoal flex items-center gap-1.5">
              <KeyRound className="h-4 w-4 text-terracotta" /> Bearer API / MCP Token
            </h2>
            <p className="text-xs text-muted">
              Mint a Bearer token for testing the 8 MCP tools at <code>/api/mcp</code> or stdio MCP server. Evaluators can also call <code>POST /api/eval/token</code>.
            </p>
            <button
              type="button"
              onClick={handleMintToken}
              className="w-full rounded-xl border border-burgundy bg-burgundy-soft px-4 py-2 text-xs font-semibold text-burgundy hover:bg-burgundy hover:text-white min-h-[40px]"
            >
              Generate Bearer Token
            </button>
            {mintedToken && (
              <div className="rounded-xl bg-cream p-2.5 text-[11px] break-all font-mono text-charcoal">
                {mintedToken}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Admin configurable reward tiers */}
      {user?.role === "admin" && tiers.length > 0 && (
        <section className="twiggy-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-charcoal">
            Admin: Configure Twiggy Coin Reward Tiers
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {tiers.map((tier, idx) => (
              <div key={tier.id} className="rounded-2xl border border-sand-border bg-cream p-4 space-y-2.5 text-xs">
                <div className="font-bold text-charcoal">{tier.name}</div>
                <label className="block space-y-1">
                  <span className="text-muted">Coins required</span>
                  <input
                    type="number"
                    value={tier.coins_required}
                    onChange={(e) => {
                      const next = [...tiers];
                      next[idx] = { ...tier, coins_required: Number(e.target.value) };
                      setTiers(next);
                    }}
                    className="w-full rounded-lg border border-sand-border bg-white px-2.5 py-1.5"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-muted">Discount (₹)</span>
                  <input
                    type="number"
                    value={tier.discount_rupees}
                    onChange={(e) => {
                      const next = [...tiers];
                      next[idx] = { ...tier, discount_rupees: Number(e.target.value) };
                      setTiers(next);
                    }}
                    className="w-full rounded-lg border border-sand-border bg-white px-2.5 py-1.5"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => handleSaveTier(tiers[idx])}
                  className="w-full rounded-xl bg-burgundy py-2 text-xs font-semibold text-white min-h-[38px]"
                >
                  Save Tier
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
