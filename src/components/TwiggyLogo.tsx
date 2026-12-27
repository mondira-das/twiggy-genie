
"use client";

interface TwiggyLogoProps {
  compact?: boolean;
  className?: string;
}

function TwiggyCartEmblem({ size = 38 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="2" y="2" width="60" height="60" rx="18" fill="#FCEEE3" stroke="#E6D7C6" strokeWidth="1.5" />
      <path d="M8 29H15" stroke="#C95A2E" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
      <path d="M6 35H13" stroke="#C95A2E" strokeWidth="2.4" strokeLinecap="round" opacity="0.45" />
      <path d="M10 41H15" stroke="#C95A2E" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
      <path d="M31 15C29.5 13 32.5 11.5 31 9.5" stroke="#C95A2E" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M39 14C37.5 12 40.5 10.5 39 8.5" stroke="#C95A2E" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M27 22C24.5 22 23.5 19 26 17.5C26.5 14.5 30.5 13.5 33 15.5C35.5 13.5 39.5 14.5 40 17.5C42.5 19 41.5 22 39 22Z" fill="#FFFDF9" stroke="#6B1D2A" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M15 24H19.5L21.5 30" stroke="#6B1D2A" strokeWidth="3" strokeLinecap="round" />
      <path d="M24 27C24.5 23 29 21 34.5 21C40 21 44.5 23 45 27" fill="#E06D3B" />
      <ellipse cx="42" cy="22" rx="3" ry="1.8" transform="rotate(-25 42 22)" fill="#2B6A48" />
      <path d="M20.5 27H49.5L45.5 43.5H24L20.5 27Z" fill="#6B1D2A" stroke="#6B1D2A" strokeWidth="2" />
      <circle cx="30" cy="34" r="2.2" fill="#FFFDF9" />
      <circle cx="40" cy="34" r="2.2" fill="#FFFDF9" />
      <circle cx="30.6" cy="33.5" r="0.8" fill="#231F20" />
      <circle cx="40.6" cy="33.5" r="0.8" fill="#231F20" />
      <ellipse cx="26.5" cy="36.5" rx="2" ry="1.1" fill="#F29E84" opacity="0.8" />
      <ellipse cx="43.5" cy="36.5" rx="2" ry="1.1" fill="#F29E84" opacity="0.8" />
      <path d="M32 37.5Q35 41 38 37.5" stroke="#FFFDF9" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M25 47H45" stroke="#C95A2E" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="28" cy="49.5" r="4.2" fill="#C95A2E" stroke="#6B1D2A" strokeWidth="1.8" />
      <circle cx="28" cy="49.5" r="1.3" fill="#FFFDF9" />
      <circle cx="42" cy="49.5" r="4.2" fill="#C95A2E" stroke="#6B1D2A" strokeWidth="1.8" />
      <circle cx="42" cy="49.5" r="1.3" fill="#FFFDF9" />
    </svg>
  );
}

export function TwiggyLogo({
  compact = false,
  className = "",
}: TwiggyLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none group ${className}`}>
      <div className="transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-105">
        <TwiggyCartEmblem size={compact ? 34 : 42} />
      </div>

      <div className="flex flex-col leading-none">
        <span
          className="font-bold tracking-tight text-burgundy"
          style={{
            fontFamily: "var(--font-display)",
            fontSize: compact ? "1.18rem" : "1.42rem",
          }}
        >
          Twiggy
        </span>

        {!compact && (
          <span className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-terracotta">
            Genie
          </span>
        )}
      </div>
    </div>
  );
}
