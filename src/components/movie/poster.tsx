import Image from "next/image";

import { CineMatchMark } from "@/components/brand/cinematch-logo";
import { cn } from "@/lib/utils";

type PosterProps = {
  src: string | null;
  title: string;
  sizes: string;
  priority?: boolean;
  className?: string;
};

/**
 * Fills its nearest positioned ancestor. Falls back to a crisp editorial card
 * when TMDB has no poster.
 */
export function Poster({ src, title, sizes, priority, className }: PosterProps) {
  return (
    <div className={cn("absolute inset-0 overflow-hidden bg-ink-950", className)}>
      {src ? (
        <Image src={src} alt="" fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <div className="from-ink-900 flex size-full flex-col items-center justify-center gap-3 bg-gradient-to-br via-ink-950 to-ink-800 p-6 text-center">
          <CineMatchMark variant="dark" className="size-10 opacity-40" />
          <span className="font-display text-xl leading-tight font-bold text-white/85">
            {title}
          </span>
        </div>
      )}
    </div>
  );
}
