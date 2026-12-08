/**
 * TMDB genre identifiers are stable across the API. Keeping the canonical list
 * locally avoids a network round trip just to label a filter chip.
 */
export const GENRE_NAMES: Readonly<Record<number, string>> = {
  12: "Adventure",
  14: "Fantasy",
  16: "Animation",
  18: "Drama",
  27: "Horror",
  28: "Action",
  35: "Comedy",
  36: "History",
  37: "Western",
  53: "Thriller",
  80: "Crime",
  99: "Documentary",
  878: "Science Fiction",
  9648: "Mystery",
  10402: "Music",
  10749: "Romance",
  10751: "Family",
  10752: "War",
};

export type FilterGenre = {
  id: number;
  name: string;
  slug: string;
};

export const FILTER_GENRES: readonly FilterGenre[] = [
  { id: 28, name: "Action", slug: "action" },
  { id: 35, name: "Comedy", slug: "comedy" },
  { id: 18, name: "Drama", slug: "drama" },
  { id: 878, name: "Sci-Fi", slug: "sci-fi" },
  { id: 53, name: "Thriller", slug: "thriller" },
  { id: 27, name: "Horror", slug: "horror" },
  { id: 10749, name: "Romance", slug: "romance" },
  { id: 16, name: "Animation", slug: "animation" },
];

export function genreNames(ids: readonly number[]): string[] {
  return ids.map((id) => GENRE_NAMES[id]).filter((name): name is string => Boolean(name));
}

export function resolveGenreSlug(slug: string | undefined): FilterGenre | undefined {
  if (!slug) return undefined;
  return FILTER_GENRES.find((genre) => genre.slug === slug);
}
