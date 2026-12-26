"use client";

import React, { useState } from "react";
import { LOCAL_FALLBACK_IMAGE } from "@/lib/images";
import { DishVisual } from "./DishVisual";

export function FoodImage({
  src,
  alt,
  cuisine,
  className = "",
  priority = false,
}: {
  src: string;
  alt: string;
  cuisine?: string;
  className?: string;
  priority?: boolean;
}) {
  const [stage, setStage] = useState<"primary" | "fallback" | "visual">("primary");

  if (stage === "visual") {
    return <DishVisual cuisine={cuisine} name={alt} className={`h-full w-full ${className}`} />;
  }

  const activeSrc = stage === "primary" ? src : LOCAL_FALLBACK_IMAGE;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={activeSrc}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={() => {
        if (stage === "primary" && src !== LOCAL_FALLBACK_IMAGE) {
          setStage("fallback");
        } else {
          setStage("visual");
        }
      }}
      className={className}
    />
  );
}
