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

export type SwipeRecord = {
  movie: DeckMovie;
  action: SwipeAction;
};

export type DeckState = {
  movies: DeckMovie[];
  cursor: number;
  history: SwipeRecord[];
  undosLeft: number;
  swipesThisSession: number;
};

export type MatchResult = {
  movie: DeckMovie;
  playerOneAction: SwipeAction;
  playerTwoAction: SwipeAction;
  matchScore: number;
};

export type DeckStats = {
  liked: number;
  superliked: number;
  passed: number;
};
