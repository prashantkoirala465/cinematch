import { Film } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

export function Wordmark({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn("group inline-flex items-center gap-2.5", className)}
      aria-label="CineMatch home"
    >
      <span className="grid size-8 place-items-center rounded-full bg-ember-500 text-ink-950 transition-transform duration-300 group-hover:-rotate-12">
        <Film className="size-4" strokeWidth={2.25} aria-hidden="true" />
      </span>
      <span className="font-display text-xl tracking-tight">
        Cine<span className="text-ember-400">Match</span>
      </span>
    </Link>
  );
}
