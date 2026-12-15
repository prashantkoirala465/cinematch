import Link from "next/link";

import { CineMatchLogo } from "@/components/brand/cinematch-logo";
import { cn } from "@/lib/utils";

export function Wordmark({
  className,
  variant = "light",
}: {
  className?: string;
  variant?: "light" | "dark";
}) {
  return (
    <Link
      href="/"
      className={cn("inline-flex items-center transition-opacity hover:opacity-85", className)}
      aria-label="CineMatch home"
    >
      <CineMatchLogo variant={variant} className="h-6 sm:h-7" />
    </Link>
  );
}
