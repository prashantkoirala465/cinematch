export type Gender = "woman" | "man" | "nonbinary";
export type InterestedIn = "women" | "men" | "everyone";

export type PersonMovie = {
  id: number;
  title: string;
  year: string | null;
  posterPath: string | null;
  rating: number;
  genres: string[];
};

export type Person = {
  userId: string;
  displayName: string;
  age: number | null;
  gender: Gender | null;
  city: string | null;
  languages: string[];
  occupation: string | null;
  bio: string | null;
  photoUrl: string | null;
  likedMovies: PersonMovie[];
  sharedMovies: PersonMovie[];
  matchScore: number;
};

export type MyProfile = {
  userId: string;
  displayName: string;
  birthDate: string | null;
  age: number | null;
  gender: Gender | null;
  interestedIn: InterestedIn | null;
  city: string | null;
  languages: string[];
  occupation: string | null;
  bio: string | null;
  photoUrl: string | null;
  onboardingCompleted: boolean;
  likedMovieCount: number;
};

export type PersonMatch = {
  id: string;
  createdAt: string;
  person: Person;
  sharedMovies: PersonMovie[];
};

export type SwipeAction = "pass" | "like";

export const GENDER_LABELS: Record<Gender, string> = {
  woman: "Woman",
  man: "Man",
  nonbinary: "Non-binary",
};

export const INTEREST_LABELS: Record<InterestedIn, string> = {
  women: "Women",
  men: "Men",
  everyone: "Everyone",
};

export const LANGUAGE_OPTIONS = [
  "English",
  "Nepali",
  "Hindi",
  "Newari",
  "Bengali",
  "Tamil",
  "Spanish",
  "French",
  "Japanese",
  "Korean",
  "Mandarin",
  "Arabic",
] as const;

export const PRESET_PHOTOS = [5, 12, 15, 25, 32, 44, 47, 60, 33, 45].map((id) => ({
  id,
  url: `https://i.pravatar.cc/600?img=${id}`,
}));
