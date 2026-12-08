import type { DeckMovie, SwipeRecord } from "./types";

export type GenreAffinity = {
  genre: string;
  score: number;
  count: number;
};

export type TasteProfile = {
  swipesCount: number;
  likesCount: number;
  topGenres: GenreAffinity[];
  preferredEra: string | null;
  averageLikedRating: number | null;
};

export type MovieMatchScore = {
  percent: number;
  reason: string;
};

const ACTION_WEIGHT: Record<SwipeRecord["action"], number> = {
  pass: -0.5,
  like: 1,
  superlike: 2,
};

export function buildTasteProfile(history: SwipeRecord[]): TasteProfile {
  const genreScores = new Map<string, { score: number; likes: number }>();
  const likedYears: number[] = [];
  const likedRatings: number[] = [];
  let likesCount = 0;

  for (const record of history) {
    const weight = ACTION_WEIGHT[record.action];
    const isPositive = record.action === "like" || record.action === "superlike";

    if (isPositive) {
      likesCount += 1;
      likedRatings.push(record.movie.rating);
      const year = Number(record.movie.year);
      if (Number.isFinite(year) && year > 1900) {
        likedYears.push(year);
      }
    }

    for (const genre of record.movie.genres) {
      const current = genreScores.get(genre) ?? { score: 0, likes: 0 };
      genreScores.set(genre, {
        score: current.score + weight,
        likes: current.likes + (isPositive ? 1 : 0),
      });
    }
  }

  const positiveGenres = [...genreScores.entries()]
    .filter(([, data]) => data.score > 0)
    .sort((a, b) => b[1].score - a[1].score);

  const maxScore = positiveGenres[0]?.[1].score ?? 1;

  const topGenres: GenreAffinity[] = positiveGenres.slice(0, 4).map(([genre, data]) => ({
    genre,
    score: Math.round((data.score / maxScore) * 100),
    count: data.likes,
  }));

  let preferredEra: string | null = null;
  if (likedYears.length > 0) {
    const avgYear = likedYears.reduce((sum, y) => sum + y, 0) / likedYears.length;
    if (avgYear >= 2020) preferredEra = "2020s";
    else if (avgYear >= 2010) preferredEra = "2010s";
    else if (avgYear >= 2000) preferredEra = "2000s";
    else preferredEra = "Classics";
  }

  const averageLikedRating =
    likedRatings.length > 0
      ? Math.round((likedRatings.reduce((sum, r) => sum + r, 0) / likedRatings.length) * 10) / 10
      : null;

  return {
    swipesCount: history.length,
    likesCount,
    topGenres,
    preferredEra,
    averageLikedRating,
  };
}

export function scoreMovieForTaste(
  movie: DeckMovie,
  profile: TasteProfile,
): MovieMatchScore | null {
  if (profile.likesCount < 1 || profile.topGenres.length === 0) {
    return null;
  }

  const genreMap = new Map(profile.topGenres.map((item) => [item.genre, item.score]));
  const matchingGenres = movie.genres.filter((genre) => genreMap.has(genre));

  const genreBoost =
    matchingGenres.length > 0
      ? matchingGenres.reduce((sum, g) => sum + (genreMap.get(g) ?? 0), 0) /
        (matchingGenres.length * 100)
      : 0;

  const ratingFit =
    profile.averageLikedRating !== null
      ? Math.max(0, 1 - Math.abs(movie.rating - profile.averageLikedRating) / 3)
      : 0.5;

  const raw = Math.round(54 + genreBoost * 32 + ratingFit * 12);
  const percent = Math.max(52, Math.min(98, raw));

  const reason =
    matchingGenres.length > 0
      ? `Matches your ${matchingGenres.slice(0, 2).join(" & ")} picks`
      : movie.rating >= 7.8
        ? "Critically acclaimed pick for your deck"
        : "Fresh wildcard beyond your usual genres";

  return { percent, reason };
}
