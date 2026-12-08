import { cn } from "@/lib/utils";

export function MatchDualRings({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 136 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("h-12 w-auto", className)}
    >
      <circle cx="46" cy="40" r="28" stroke="#12141B" strokeWidth="6" />
      <circle cx="90" cy="40" r="28" stroke="#E6324B" strokeWidth="6" />
      <circle cx="68" cy="40" r="14" fill="#E6324B" />
      <path d="M64 33.5L75.5 40L64 46.5V33.5Z" fill="#FFFFFF" />
    </svg>
  );
}

export function SwipeStamp({
  variant,
  className,
}: {
  variant: "like" | "pass" | "superlike";
  className?: string;
}) {
  const config = {
    like: {
      label: "WATCH",
      stroke: "#E6324B",
      bg: "rgba(255,255,255,0.94)",
      text: "#E6324B",
    },
    pass: {
      label: "SKIP",
      stroke: "#12141B",
      bg: "rgba(255,255,255,0.92)",
      text: "#12141B",
    },
    superlike: {
      label: "TOP PICK",
      stroke: "#E6324B",
      bg: "#E6324B",
      text: "#FFFFFF",
    },
  }[variant];

  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-xl border-[3px] px-3.5 py-1.5 shadow-lg backdrop-blur-sm",
        className,
      )}
      style={{
        borderColor: config.stroke,
        backgroundColor: config.bg,
        color: config.text,
      }}
    >
      <svg viewBox="0 0 20 20" className="size-4 shrink-0" fill="none" aria-hidden="true">
        {variant === "pass" ? (
          <path
            d="M5 5L15 15M15 5L5 15"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        ) : variant === "superlike" ? (
          <path
            d="M10 2.5L12.3 7.2L17.5 7.9L13.7 11.6L14.6 16.8L10 14.3L5.4 16.8L6.3 11.6L2.5 7.9L7.7 7.2L10 2.5Z"
            fill="currentColor"
          />
        ) : (
          <path d="M6.5 4.5L15.5 10L6.5 15.5V4.5Z" fill="currentColor" />
        )}
      </svg>
      <span className="font-display text-base font-extrabold tracking-[0.14em] uppercase">
        {config.label}
      </span>
    </div>
  );
}

export function FilmSprocketStrip({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 14"
      preserveAspectRatio="none"
      className={cn("h-3.5 w-full", className)}
      aria-hidden="true"
    >
      <pattern id="sprockets" width="24" height="14" patternUnits="userSpaceOnUse">
        <rect x="6" y="3" width="12" height="8" rx="2" fill="currentColor" opacity="0.14" />
      </pattern>
      <rect width="400" height="14" fill="url(#sprockets)" />
    </svg>
  );
}

export function EmptyDeckIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("h-28 w-auto", className)}
    >
      <rect
        x="24"
        y="32"
        width="74"
        height="96"
        rx="12"
        transform="rotate(-11 24 32)"
        fill="#F6F5F1"
        stroke="#ECEAE3"
        strokeWidth="2"
      />
      <rect
        x="118"
        y="20"
        width="74"
        height="96"
        rx="12"
        transform="rotate(9 118 20)"
        fill="#FFF2F4"
        stroke="#FAD1D8"
        strokeWidth="2"
      />
      <rect
        x="71"
        y="16"
        width="78"
        height="104"
        rx="14"
        fill="#FFFFFF"
        stroke="#12141B"
        strokeWidth="2.5"
      />
      <circle cx="110" cy="60" r="21" fill="#12141B" />
      <path d="M104 51.5L119 60L104 68.5V51.5Z" fill="#E6324B" />
      <rect x="87" y="92" width="46" height="6" rx="3" fill="#ECEAE3" />
      <rect x="95" y="103" width="30" height="5" rx="2.5" fill="#E6324B" opacity="0.65" />
    </svg>
  );
}

export function TmdbLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 185 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="The Movie Database (TMDB)"
      className={cn("h-3.5 w-auto", className)}
    >
      <rect x="0" y="3" width="52" height="18" rx="9" fill="#01B4E4" />
      <rect x="10" y="9" width="32" height="6" rx="3" fill="#90CEA1" />
      <text
        x="62"
        y="17"
        fill="currentColor"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        fontSize="14"
        fontWeight="800"
        letterSpacing="0.08em"
      >
        TMDB API
      </text>
    </svg>
  );
}
