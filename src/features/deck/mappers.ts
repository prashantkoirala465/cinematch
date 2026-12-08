import type { MovieSummary } from "@/lib/tmdb/schemas";
import { backdropUrl, posterUrl } from "@/lib/tmdb/images";
import { genreNames } from "@/lib/tmdb/genres";

import type { DeckMovie } from "./types";

export function toDeckMovie(movie: MovieSummary): DeckMovie {
  return {
    id: movie.id,
    title: movie.title,
    year: movie.release_date.slice(0, 4) || null,
    overview: movie.overview,
    posterUrl: posterUrl(movie.poster_path),
    backdropUrl: backdropUrl(movie.backdrop_path),
    rating: Math.round(movie.vote_average * 10) / 10,
    voteCount: movie.vote_count,
    genres: genreNames(movie.genre_ids),
    genreIds: movie.genre_ids,
    language: movie.original_language.toUpperCase(),
  };
}
