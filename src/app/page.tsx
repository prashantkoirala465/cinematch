import { GenreChips } from "@/components/deck/genre-chips";
import { SwipeDeck } from "@/components/deck/swipe-deck";
import { TrendingFilmstrip } from "@/components/deck/trending-filmstrip";
import { parsePartnerLikesParam } from "@/features/deck/match-session";
import { toDeckMovie } from "@/features/deck/mappers";
import { isSupabaseConfigured } from "@/lib/env";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import {
  getDiscoverDeck,
  getMoviesByIds,
  getTrendingShowcase,
  resolveGenreSlug,
  type DiscoverLane,
} from "@/lib/tmdb";

type HomePageProps = {
  searchParams: Promise<{
    genre?: string;
    lane?: string;
    mode?: string;
    p1?: string;
    likes?: string;
  }>;
};

const VALID_LANES = new Set<DiscoverLane>(["popular", "trending", "now_playing", "top_rated"]);

export default async function HomePage({ searchParams }: HomePageProps) {
  const { genre, lane, mode, p1, likes } = await searchParams;

  const activeGenre = resolveGenreSlug(genre);
  const activeLane: DiscoverLane = VALID_LANES.has(lane as DiscoverLane)
    ? (lane as DiscoverLane)
    : "popular";
  const partnerLikes = parsePartnerLikesParam(likes);
  const initialMode = mode === "duo" || partnerLikes.length > 0 ? "duo" : "solo";

  const [discoverMovies, partnerMovies, showcase, user] = await Promise.all([
    getDiscoverDeck({ genreId: activeGenre?.id, lane: activeLane }),
    partnerLikes.length > 0 ? getMoviesByIds(partnerLikes) : Promise.resolve([]),
    getTrendingShowcase(),
    getAuthenticatedUser(),
  ]);

  const seen = new Set<number>();
  const combined = [...partnerMovies, ...discoverMovies].filter((movie) => {
    if (seen.has(movie.id)) return false;
    seen.add(movie.id);
    return true;
  });

  const deck = combined.map(toDeckMovie);
  const deckKey = `${activeGenre?.slug ?? activeLane}-${partnerLikes.join(",") || "solo"}`;
  const userDisplayName =
    (user?.user_metadata?.display_name as string | undefined) ?? user?.email?.split("@")[0] ?? null;

  return (
    <>
      <GenreChips activeSlug={activeGenre?.slug} activeLane={activeLane} mode={initialMode} />

      <SwipeDeck
        key={deckKey}
        movies={deck}
        initialMode={initialMode}
        initialPartnerName={p1}
        initialPartnerLikes={partnerLikes}
        activeGenreSlug={activeGenre?.slug}
        activeLane={activeLane}
        isAuthenticated={Boolean(user)}
        isSupabaseConfigured={isSupabaseConfigured}
        userDisplayName={userDisplayName}
      />

      <TrendingFilmstrip movies={showcase} />
    </>
  );
}
