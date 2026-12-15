import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { toDeckMovie } from "@/features/deck/mappers";
import type { DeckMovie } from "@/features/deck/types";
import { apiFetch, getAuthenticatedUser, getMyProfile } from "@/lib/api/server";
import { getDiscoverDeck } from "@/lib/tmdb";
import { backdropUrl, posterUrl } from "@/lib/tmdb/images";

export const metadata: Metadata = {
  title: "Set up your profile",
};

type InteractionRecord = {
  tmdbId: number;
  action: "pass" | "like" | "superlike";
  title: string;
  year: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  overview: string;
  rating: number;
  voteCount: number;
  genres: string[];
  language: string;
};

function interactionToDeckMovie(interaction: InteractionRecord): DeckMovie {
  return {
    id: interaction.tmdbId,
    title: interaction.title,
    year: interaction.year,
    overview: interaction.overview,
    posterUrl: posterUrl(interaction.posterPath),
    backdropUrl: backdropUrl(interaction.backdropPath),
    rating: interaction.rating,
    voteCount: interaction.voteCount,
    genres: interaction.genres,
    language: interaction.language,
  };
}

export default async function OnboardingPage() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent("/onboarding")}`);
  }

  const profile = await getMyProfile();
  if (!profile) {
    redirect(`/login?next=${encodeURIComponent("/onboarding")}`);
  }
  if (profile.onboardingCompleted) {
    redirect("/");
  }

  const [firstPage, secondPage, interactionsResponse] = await Promise.all([
    getDiscoverDeck({ lane: "popular", page: 1 }),
    getDiscoverDeck({ lane: "popular", page: 2 }),
    apiFetch("/interactions"),
  ]);

  const interactionsPayload = interactionsResponse.ok
    ? ((await interactionsResponse.json().catch(() => ({}))) as {
        interactions?: InteractionRecord[];
      })
    : {};

  const interactions = interactionsPayload.interactions ?? [];
  const swipedIds = new Set(interactions.map((interaction) => interaction.tmdbId));
  const initialLikedMovies = interactions
    .filter((interaction) => interaction.action === "like" || interaction.action === "superlike")
    .map(interactionToDeckMovie);

  const seen = new Set<number>();
  const movies = [...firstPage, ...secondPage].map(toDeckMovie).filter((movie) => {
    if (seen.has(movie.id) || swipedIds.has(movie.id)) return false;
    seen.add(movie.id);
    return true;
  });

  return (
    <OnboardingFlow profile={profile} movies={movies} initialLikedMovies={initialLikedMovies} />
  );
}
