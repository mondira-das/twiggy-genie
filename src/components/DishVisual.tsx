"use client";

import React from "react";
import {
  ChefHat,
  Coffee,
  Cookie,
  Fish,
  Flame,
  Leaf,
  Salad,
  Soup,
  Utensils,
} from "lucide-react";

const CUISINE_THEME: Record<string, { bg: string; fg: string; label: string }> = {
  "South Indian": { bg: "bg-[#F5E9DC]", fg: "text-[#8A3B12]", label: "South Indian" },
  "North Indian": { bg: "bg-[#F6E4E1]", fg: "text-[#6B1D2A]", label: "North Indian" },
  Biryani: { bg: "bg-[#F9EBDD]", fg: "text-[#9E421B]", label: "Biryani" },
  Chinese: { bg: "bg-[#F3E5DE]", fg: "text-[#7A2A1E]", label: "Chinese" },
  "Street Food": { bg: "bg-[#FBF0DC]", fg: "text-[#8C5308]", label: "Street Food" },
  Healthy: { bg: "bg-[#E6F0E8]", fg: "text-[#2B6244]", label: "Healthy" },
  Desserts: { bg: "bg-[#F5E6EC]", fg: "text-[#752242]", label: "Desserts" },
  Seafood: { bg: "bg-[#E6EEF0]", fg: "text-[#265463]", label: "Seafood" },
};

function CuisineIcon({ cuisine, className }: { cuisine?: string; className: string }) {
  switch (cuisine) {
    case "South Indian":
      return <Coffee className={className} />;
    case "North Indian":
      return <Soup className={className} />;
    case "Biryani":
      return <Flame className={className} />;
    case "Chinese":
      return <Utensils className={className} />;
    case "Street Food":
      return <ChefHat className={className} />;
    case "Healthy":
      return <Salad className={className} />;
    case "Desserts":
      return <Cookie className={className} />;
    case "Seafood":
      return <Fish className={className} />;
    default:
      return <Leaf className={className} />;
  }
}

export function DishVisual({
  cuisine,
  name,
  className = "h-32",
}: {
  cuisine?: string;
  name: string;
  className?: string;
}) {
  const theme = CUISINE_THEME[cuisine || ""] ?? {
    bg: "bg-[#F3EAE0]",
    fg: "text-[#6B1D2A]",
    label: cuisine || "Fresh Kitchen",
  };
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  return (
    <div
      className={`relative flex items-center justify-center rounded-xl overflow-hidden ${theme.bg} ${theme.fg} ${className}`}
    >
      <div className="flex flex-col items-center justify-center gap-1.5 px-3 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/75 shadow-sm">
          <CuisineIcon cuisine={cuisine} className="h-5 w-5" />
        </div>
        <span className="text-[11px] font-semibold tracking-wide opacity-80">
          {theme.label}
        </span>
      </div>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-2 -right-1 text-5xl font-bold opacity-[0.07]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        {initials}
      </span>
    </div>
  );
}

export function VegIndicator({
  vegType,
  jain,
}: {
  vegType: "veg" | "egg" | "nonveg";
  jain?: boolean;
}) {
  const color =
    vegType === "veg"
      ? "border-[#2F6F4E] text-[#2F6F4E]"
      : vegType === "egg"
      ? "border-[#A86408] text-[#A86408]"
      : "border-[#8F1D2C] text-[#8F1D2C]";
  const dot =
    vegType === "veg"
      ? "bg-[#2F6F4E]"
      : vegType === "egg"
      ? "bg-[#A86408]"
      : "bg-[#8F1D2C]";
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        title={vegType === "veg" ? "Vegetarian" : vegType === "egg" ? "Eggetarian" : "Non-vegetarian"}
        className={`inline-flex h-4 w-4 items-center justify-center rounded-[4px] border-[1.5px] bg-white ${color}`}
      >
        <span className={`h-2 w-2 rounded-full ${dot}`} />
      </span>
      {jain && (
        <span className="rounded-full bg-sage-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sage">
          Jain
        </span>
      )}
    </span>
  );
}
