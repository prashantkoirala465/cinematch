import Link from "next/link";

import { FILTER_GENRES, type DiscoverLane } from "@/lib/tmdb";
import { cn } from "@/lib/utils";

type GenreChipsProps = {
  activeSlug?: string;
  activeLane?: DiscoverLane;
  mode?: "solo" | "duo";
};

const LANES: { id: DiscoverLane; label: string }[] = [
  { id: "popular", label: "All films" },
  { id: "trending", label: "Trending" },
  { id: "now_playing", label: "In theatres" },
  { id: "top_rated", label: "Top rated" },
];

export function GenreChips({ activeSlug, activeLane = "popular", mode }: GenreChipsProps) {
  function buildHref({ slug, lane }: { slug?: string; lane?: DiscoverLane }) {
    const params = new URLSearchParams();
    if (slug) params.set("genre", slug);
    if (lane && lane !== "popular") params.set("lane", lane);
    if (mode === "duo") params.set("mode", "duo");
    const query = params.toString();
    return query ? `/?${query}` : "/";
  }

  return (
    <nav aria-label="Filter films by genre" className="border-b border-border bg-white">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        <ul className="no-scrollbar flex items-center gap-5 overflow-x-auto">
          {LANES.map((lane) => {
            const isActive = !activeSlug && activeLane === lane.id;
            return (
              <li key={lane.id} className="shrink-0">
                <FilterTab
                  href={buildHref({ lane: lane.id })}
                  label={lane.label}
                  isActive={isActive}
                />
              </li>
            );
          })}

          <li aria-hidden="true" className="h-4 w-px shrink-0 bg-border" />

          {FILTER_GENRES.map((genre) => (
            <li key={genre.id} className="shrink-0">
              <FilterTab
                href={buildHref({ slug: genre.slug })}
                label={genre.name}
                isActive={activeSlug === genre.slug}
              />
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

function FilterTab({ href, label, isActive }: { href: string; label: string; isActive: boolean }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={isActive ? "true" : undefined}
      className={cn(
        "relative inline-flex h-11 items-center text-sm whitespace-nowrap transition-colors",
        isActive
          ? "font-semibold text-ink-950 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-crimson-500"
          : "font-medium text-ink-600 hover:text-ink-950",
      )}
    >
      {label}
    </Link>
  );
}
