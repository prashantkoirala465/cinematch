import Image from "next/image";

import { cn } from "@/lib/utils";

type PosterProps = {
  src: string | null;
  title: string;
  sizes: string;
  priority?: boolean;
  className?: string;
};

/**
 * Fills its nearest positioned ancestor. Falls back to a typographic card when
 * TMDB has no poster, which is common for older and regional titles.
 */
export function Poster({ src, title, sizes, priority, className }: PosterProps) {
  return (
    <div className={cn("absolute inset-0 overflow-hidden", className)}>
      {src ? (
        <Image src={src} alt="" fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <div className="grid size-full place-items-center bg-gradient-to-br from-ink-700 via-ink-800 to-ink-950">
          <span className="px-8 text-center font-display text-2xl leading-tight text-mist-300">
            {title}
          </span>
        </div>
      )}
    </div>
  );
}
