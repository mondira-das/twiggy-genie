"use client";

import React from "react";

/**
 * Cute original Twiggy strawberry-genie mascot rendered as a crisp inline SVG.
 * Scales perfectly at any size with zero network dependency.
 */
export function TwiggyBuddyMascot({
  size = 44,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Soft warm cloud base */}
      <ellipse cx="40" cy="68" rx="22" ry="6" fill="#FCEEE3" />
      <circle cx="27" cy="66" r="5" fill="#FFFDF9" />
      <circle cx="53" cy="66" r="5" fill="#FFFDF9" />
      <ellipse cx="40" cy="66" rx="16" ry="5" fill="#FFFDF9" />

      {/* Cute leafy sprout hat */}
      <path
        d="M40 18 C36 10, 26 9, 25 16 C28 19, 35 20, 40 20 Z"
        fill="#2B6A48"
      />
      <path
        d="M40 18 C44 9, 55 9, 56 16 C52 19, 45 20, 40 20 Z"
        fill="#3B875E"
      />
      <rect x="38.2" y="13" width="3.6" height="8" rx="1.8" fill="#2B6A48" />

      {/* Plump strawberry-terracotta body */}
      <path
        d="M40 19 C56 19, 64 31, 61 45 C58 58, 49 63, 40 63 C31 63, 22 58, 19 45 C16 31, 24 19, 40 19 Z"
        fill="#C95A2E"
      />
      {/* Subtle top warm highlight */}
      <ellipse cx="32" cy="29" rx="6" ry="3.5" transform="rotate(-24 32 29)" fill="#E57A4D" opacity="0.55" />

      {/* Tiny golden seeds */}
      <circle cx="26" cy="40" r="1.3" fill="#FDE4C8" opacity="0.65" />
      <circle cx="54" cy="41" r="1.3" fill="#FDE4C8" opacity="0.65" />
      <circle cx="31" cy="54" r="1.2" fill="#FDE4C8" opacity="0.55" />
      <circle cx="49" cy="54" r="1.2" fill="#FDE4C8" opacity="0.55" />

      {/* Cozy burgundy chef scarf */}
      <path
        d="M23 50 Q40 57 57 50 Q55 56 40 58 Q25 56 23 50 Z"
        fill="#6B1D2A"
      />
      <path d="M47 54 L51 62 L44 61 Z" fill="#6B1D2A" />

      {/* Rosy cheeks */}
      <ellipse cx="28" cy="43" rx="4.2" ry="2.6" fill="#F6B2A4" opacity="0.85" />
      <ellipse cx="52" cy="43" rx="4.2" ry="2.6" fill="#F6B2A4" opacity="0.85" />

      {/* Sparkling friendly eyes */}
      <circle cx="32.5" cy="37.5" r="3.8" fill="#231F20" />
      <circle cx="47.5" cy="37.5" r="3.8" fill="#231F20" />
      <circle cx="33.8" cy="36.2" r="1.4" fill="#FFFDF9" />
      <circle cx="48.8" cy="36.2" r="1.4" fill="#FFFDF9" />

      {/* Happy smile */}
      <path
        d="M35.5 43.5 Q40 48.2 44.5 43.5"
        stroke="#231F20"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />

      {/* Tiny sparkle */}
      <path
        d="M65 21 L66.5 25 L70.5 26.5 L66.5 28 L65 32 L63.5 28 L59.5 26.5 L63.5 25 Z"
        fill="#E06D3B"
      />
    </svg>
  );
}
