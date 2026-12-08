import { cn } from "@/lib/utils";

type LogoProps = {
  variant?: "light" | "dark";
  className?: string;
};

/**
 * Official CineMatch wordmark from brand SVG.
 * Uses the exact geometric aperture-C and match-cut-M paths (#12141B + #E6324B).
 */
export function CineMatchLogo({ variant = "light", className }: LogoProps) {
  const cineFill = variant === "dark" ? "#FFFFFF" : "#12141B";

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="88 102 1026 156"
      role="img"
      aria-label="CineMatch"
      className={cn("h-7 w-auto select-none", className)}
    >
      <g fill={cineFill} fillRule="evenodd">
        <g>
          <path d="M 223.5 135.1 A 73 73 0 1 0 223.5 224.9 L 201.5 207.7 A 45 45 0 1 1 201.5 152.3 Z" />
          <path
            fill="#E6324B"
            d="M 152 162.5 Q 152 158 155.9 160.2 L 188.1 177.8 Q 192 180 188.1 182.2 L 155.9 199.8 Q 152 202 152 197.5 Z"
          />
        </g>
        <rect x="239" y="109" width="29" height="23" rx="4" />
        <rect x="240" y="146" width="27" height="104" />
        <path d="M 287 250 V 194 A 51 51 0 0 1 389 194 V 250 H 362 V 194 A 24 27 0 0 0 314 194 V 250 Z" />
        <path d="M 510.3 207 H 433.1 A 26 31 0 0 0 478 217.8 L 499.8 231.9 A 53 55 0 1 1 510.3 207 Z M 434 186 A 26 31 0 0 1 482 186 Z" />
      </g>

      <g fill="#E6324B" fillRule="evenodd">
        <g>
          <path d="M 537 250 V 110 H 569 L 624.3 230.1 L 615.1 250 H 604.9 L 565 163.4 V 250 Z" />
          <path d="M 683 250 V 110 H 651 L 615.5 187.1 L 629.8 218.2 L 655 163.4 V 250 Z" />
        </g>
        <path d="M 804 146 V 250 H 777 V 246.5 A 51 55 0 1 1 777 149.5 V 146 Z M 753 167 A 24 31 0 0 0 753 229 A 24 31 0 0 0 753 167 Z" />
        <path d="M 835 116 H 862 V 146 H 886 V 169 H 862 V 206 A 17 20 0 0 0 879 226 H 888 V 250 H 879 A 44 44 0 0 1 835 206 V 169 H 820 V 146 H 835 Z" />
        <path d="M 990.1 162.6 A 51 55 0 1 0 990.1 233.4 L 969.4 217.9 A 24 31 0 1 1 969.4 178.1 Z" />
        <path d="M 1006 110 H 1033 V 149 A 51 51 0 0 1 1108 194 V 250 H 1081 V 194 A 24 27 0 0 0 1033 194 V 250 H 1006 Z" />
      </g>
    </svg>
  );
}

/**
 * Compact aperture-play C glyph extracted from the CineMatch brand mark.
 */
export function CineMatchMark({ variant = "light", className }: LogoProps) {
  const cineFill = variant === "dark" ? "#FFFFFF" : "#12141B";

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="88 102 142 156"
      role="img"
      aria-label="CineMatch"
      className={cn("size-7 shrink-0", className)}
    >
      <path
        fill={cineFill}
        fillRule="evenodd"
        d="M 223.5 135.1 A 73 73 0 1 0 223.5 224.9 L 201.5 207.7 A 45 45 0 1 1 201.5 152.3 Z"
      />
      <path
        fill="#E6324B"
        d="M 152 162.5 Q 152 158 155.9 160.2 L 188.1 177.8 Q 192 180 188.1 182.2 L 155.9 199.8 Q 152 202 152 197.5 Z"
      />
    </svg>
  );
}
