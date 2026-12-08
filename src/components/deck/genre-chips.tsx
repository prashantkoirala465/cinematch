import Link from "next/link";

import { cn } from "@/lib/utils";
import { FILTER_GENRES } from "@/lib/tmdb/genres";

type GenreChipsProps = {
  activeSlug?: string;
};

export function GenreChips({ activeSlug }: GenreChipsProps) {
  return (
    <nav aria-label="Filter films by genre">
      <ul className="flex flex-wrap gap-2">
        <li>
          <GenreChip href="/" label="All films" isActive={!activeSlug} />
        </li>
        {FILTER_GENRES.map((genre) => (
          <li key={genre.id}>
            <GenreChip
              href={`/?genre=${genre.slug}`}
              label={genre.name}
              isActive={activeSlug === genre.slug}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

function GenreChip({ href, label, isActive }: { href: string; label: string; isActive: boolean }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={isActive ? "true" : undefined}
      className={cn(
        "inline-flex h-9 items-center rounded-full border px-4 text-sm transition-colors",
        isActive
          ? "border-ember-400/50 bg-ember-500/10 text-ember-400"
          : "border-mist-100/10 text-mist-300 hover:border-mist-100/25 hover:text-mist-100",
      )}
    >
      {label}
    </Link>
  );
}
