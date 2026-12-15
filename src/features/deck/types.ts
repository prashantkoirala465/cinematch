export type DeckMovie = {
  id: number;
  title: string;
  year: string | null;
  overview: string;
  posterUrl: string | null;
  backdropUrl?: string | null;
  rating: number;
  voteCount: number;
  genres: string[];
  genreIds?: number[];
  language: string;
};

export type SwipeAction = "pass" | "like" | "superlike";
