"use client";

import { ArrowLeft, ArrowRight, Check, ImagePlus, Loader2, RotateCcw, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

import { MovieDetailsDialog } from "@/components/deck/movie-details-dialog";
import { SwipeCard } from "@/components/deck/swipe-card";
import { Button } from "@/components/ui/button";
import type { DeckMovie, SwipeAction } from "@/features/deck/types";
import {
  GENDER_LABELS,
  INTEREST_LABELS,
  LANGUAGE_OPTIONS,
  PRESET_PHOTOS,
  type Gender,
  type InterestedIn,
  type MyProfile,
} from "@/features/people/types";
import { cn } from "@/lib/utils";

import { fileToPortraitDataUrl } from "@/features/people/photo";

type OnboardingFlowProps = {
  profile: MyProfile;
  movies: DeckMovie[];
  initialLikedMovies: DeckMovie[];
};

type Step = 1 | 2 | 3 | 4;

const STEP_LABELS: Record<Step, string> = {
  1: "Basics",
  2: "About you",
  3: "Photo",
  4: "Movie taste",
};

const MIN_LIKES = 3;

function ageFromDate(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;

  const now = new Date();
  let age = now.getUTCFullYear() - date.getUTCFullYear();
  const month = now.getUTCMonth() - date.getUTCMonth();
  if (month < 0 || (month === 0 && now.getUTCDate() < date.getUTCDate())) age -= 1;
  return age;
}

function maxBirthDate() {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - 18);
  return date.toISOString().slice(0, 10);
}

export function OnboardingFlow({ profile, movies, initialLikedMovies }: OnboardingFlowProps) {
  const router = useRouter();

  const [step, setStep] = useState<Step>(() => {
    if (profile.photoUrl) return 4;
    if (profile.city) return 3;
    if (profile.birthDate) return 2;
    return 1;
  });

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [birthDate, setBirthDate] = useState(profile.birthDate ?? "");
  const [gender, setGender] = useState<Gender | null>(profile.gender);
  const [interestedIn, setInterestedIn] = useState<InterestedIn | null>(profile.interestedIn);
  const [city, setCity] = useState(profile.city ?? "");
  const [languages, setLanguages] = useState<string[]>(profile.languages ?? []);
  const [occupation, setOccupation] = useState(profile.occupation ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [photoUrl, setPhotoUrl] = useState<string | null>(profile.photoUrl);
  const [likedMovies, setLikedMovies] = useState<DeckMovie[]>(initialLikedMovies);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [movieIndex, setMovieIndex] = useState(0);
  const [moviePending, setMoviePending] = useState<SwipeAction | null>(null);
  const [detailsMovie, setDetailsMovie] = useState<DeckMovie | null>(null);
  const movieRef = useRef<DeckMovie | null>(null);

  const currentMovie = movies[movieIndex] ?? null;
  const likedCount = likedMovies.length;
  const canFinish = likedCount >= MIN_LIKES;

  useEffect(() => {
    movieRef.current = currentMovie;
  }, [currentMovie]);

  const saveProfile = useCallback(async (updates: Record<string, unknown>) => {
    const response = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    const payload = (await response.json().catch(() => ({}))) as {
      profile?: MyProfile;
      error?: string;
    };

    if (!response.ok || !payload.profile) {
      throw new Error(payload.error ?? "Could not save your profile.");
    }

    return payload.profile;
  }, []);

  async function handleBasics(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (displayName.trim().length < 2) {
      setError("Tell people your name.");
      return;
    }
    if (!birthDate) {
      setError("Add your date of birth.");
      return;
    }
    const age = ageFromDate(birthDate);
    if (age === null || age < 18) {
      setError("You must be at least 18 to use CineMatch.");
      return;
    }
    if (age > 100) {
      setError("Enter a valid date of birth.");
      return;
    }
    if (!gender) {
      setError("Choose how you identify.");
      return;
    }
    if (!interestedIn) {
      setError("Choose who you want to meet.");
      return;
    }

    setSaving(true);
    try {
      await saveProfile({ displayName: displayName.trim(), birthDate, gender, interestedIn });
      setStep(2);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAbout(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!city.trim()) {
      setError("Add your city.");
      return;
    }
    if (languages.length === 0) {
      setError("Pick at least one language.");
      return;
    }

    setSaving(true);
    try {
      await saveProfile({
        city: city.trim(),
        languages,
        occupation: occupation.trim() || null,
        bio: bio.trim() || null,
      });
      setStep(3);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePhoto(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!photoUrl) {
      setError("Choose a photo or upload one.");
      return;
    }

    setSaving(true);
    try {
      // Uploaded photos are already stored; only preset URLs need saving here.
      if (photoUrl.startsWith("https://")) {
        await saveProfile({ photoUrl });
      }
      setStep(4);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your photo.");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpload(file: File) {
    setError(null);
    setUploading(true);

    try {
      const dataUrl = await fileToPortraitDataUrl(file);
      const response = await fetch("/api/profile/photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUrl }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        profile?: MyProfile;
        error?: string;
      };

      if (!response.ok || !payload.profile) {
        throw new Error(payload.error ?? "Could not upload that photo.");
      }

      setPhotoUrl(payload.profile.photoUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not upload that photo.");
    } finally {
      setUploading(false);
    }
  }

  const requestMovieSwipe = useCallback((action: SwipeAction) => {
    setMoviePending((previous) => previous ?? action);
  }, []);

  const completeMovieSwipe = useCallback((action: SwipeAction) => {
    const movie = movieRef.current;
    setMoviePending(null);
    setMovieIndex((index) => index + 1);

    if (!movie) return;

    if (action === "like" || action === "superlike") {
      setLikedMovies((current) =>
        current.some((item) => item.id === movie.id) ? current : [movie, ...current],
      );
    }

    void fetch("/api/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, movie }),
      keepalive: true,
    }).catch(() => null);
  }, []);

  async function handleFinish() {
    setError(null);
    setSaving(true);

    try {
      const response = await fetch("/api/profile/complete", { method: "POST" });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Could not finish your profile.");
      }

      router.push("/");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not finish your profile.");
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-12">
      <header className="mb-6">
        <p className="text-xs font-semibold tracking-wide text-crimson-500 uppercase">
          {step} of 4 · {STEP_LABELS[step]}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink-950">
          {step === 1
            ? "Let's start with the basics"
            : step === 2
              ? "Tell people who you are"
              : step === 3
                ? "Add a photo"
                : "Show off your film taste"}
        </h1>
        <p className="mt-1.5 text-sm text-ink-600">
          {step === 1
            ? "Your name, age and who you are hoping to meet."
            : step === 2
              ? "A few details make a profile worth swiping on."
              : step === 3
                ? "Pick a portrait or upload your own. You can change it later."
                : "Like at least three films. These are the films people see on your card."}
        </p>

        <div className="mt-4 flex gap-1.5" aria-hidden="true">
          {([1, 2, 3, 4] as Step[]).map((item) => (
            <span
              key={item}
              className={cn(
                "h-1.5 flex-1 rounded-full",
                item <= step ? "bg-crimson-500" : "bg-border",
              )}
            />
          ))}
        </div>
      </header>

      {step === 1 ? (
        <form
          onSubmit={handleBasics}
          className="space-y-5 rounded-2xl border border-border bg-white p-5 sm:p-6"
        >
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-ink-800">First name</span>
            <input
              type="text"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              maxLength={40}
              autoComplete="given-name"
              className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm text-ink-950 outline-none focus:border-crimson-500"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-ink-800">Date of birth</span>
            <input
              type="date"
              value={birthDate}
              onChange={(event) => setBirthDate(event.target.value)}
              max={maxBirthDate()}
              className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm text-ink-950 outline-none focus:border-crimson-500"
            />
            <span className="block text-xs text-ink-400">
              Shown as your age. You must be 18 or older.
            </span>
          </label>

          <ChoiceGroup
            legend="I am a"
            options={(Object.keys(GENDER_LABELS) as Gender[]).map((value) => ({
              value,
              label: GENDER_LABELS[value],
            }))}
            selected={gender}
            onSelect={(value) => setGender(value as Gender)}
          />

          <ChoiceGroup
            legend="I want to meet"
            options={(Object.keys(INTEREST_LABELS) as InterestedIn[]).map((value) => ({
              value,
              label: INTEREST_LABELS[value],
            }))}
            selected={interestedIn}
            onSelect={(value) => setInterestedIn(value as InterestedIn)}
          />

          {error ? <ErrorNote message={error} /> : null}

          <div className="flex justify-end">
            <Button type="submit" size="lg" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              Continue
              <ArrowRight aria-hidden="true" />
            </Button>
          </div>
        </form>
      ) : null}

      {step === 2 ? (
        <form
          onSubmit={handleAbout}
          className="space-y-5 rounded-2xl border border-border bg-white p-5 sm:p-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-ink-800">City</span>
              <input
                type="text"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder="Kathmandu"
                maxLength={80}
                autoComplete="address-level2"
                className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm text-ink-950 outline-none focus:border-crimson-500"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-ink-800">Occupation</span>
              <input
                type="text"
                value={occupation}
                onChange={(event) => setOccupation(event.target.value)}
                placeholder="Product designer"
                maxLength={80}
                autoComplete="organization-title"
                className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm text-ink-950 outline-none focus:border-crimson-500"
              />
            </label>
          </div>

          <fieldset>
            <legend className="text-xs font-medium text-ink-800">Languages</legend>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {LANGUAGE_OPTIONS.map((language) => {
                const selected = languages.includes(language);
                return (
                  <button
                    key={language}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setLanguages((current) =>
                        selected
                          ? current.filter((item) => item !== language)
                          : [...current, language],
                      )
                    }
                    className={cn(
                      "cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      selected
                        ? "border-crimson-500 bg-crimson-50 text-crimson-600"
                        : "border-border bg-white text-ink-600 hover:border-ink-400",
                    )}
                  >
                    {language}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label className="block space-y-1.5">
            <span className="flex items-center justify-between text-xs font-medium text-ink-800">
              Bio
              <span className="font-normal text-ink-400">{bio.length}/400</span>
            </span>
            <textarea
              value={bio}
              onChange={(event) => setBio(event.target.value.slice(0, 400))}
              rows={4}
              placeholder="The film you defend, the snack you bring, the kind of movie night you want."
              className="w-full resize-none rounded-lg border border-border bg-white px-3 py-2 text-sm leading-relaxed text-ink-950 outline-none focus:border-crimson-500"
            />
          </label>

          {error ? <ErrorNote message={error} /> : null}

          <div className="flex items-center justify-between gap-3">
            <Button variant="ghost" size="md" onClick={() => setStep(1)}>
              <ArrowLeft aria-hidden="true" />
              Back
            </Button>
            <Button type="submit" size="lg" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              Continue
              <ArrowRight aria-hidden="true" />
            </Button>
          </div>
        </form>
      ) : null}

      {step === 3 ? (
        <form
          onSubmit={handlePhoto}
          className="space-y-5 rounded-2xl border border-border bg-white p-5 sm:p-6"
        >
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            <div className="relative h-44 w-36 shrink-0 overflow-hidden rounded-xl border border-border bg-surface">
              {photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- uploaded portraits are served from the API.
                <img src={photoUrl} alt="Your profile photo" className="size-full object-cover" />
              ) : (
                <div className="grid size-full place-items-center text-sm font-semibold text-ink-400">
                  {displayName.slice(0, 1).toUpperCase() || "?"}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-ink-950">Pick a portrait</p>
              <p className="text-xs leading-relaxed text-ink-600">
                Choose one of these, or upload a photo from your device. Keep it clear and recent.
              </p>
              <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border bg-white px-3 text-xs font-medium text-ink-950 transition-colors hover:bg-surface">
                {uploading ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <ImagePlus className="size-3.5" aria-hidden="true" />
                )}
                {uploading ? "Uploading…" : "Upload a photo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={uploading}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void handleUpload(file);
                    event.target.value = "";
                  }}
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2" aria-label="Preset portraits">
            {PRESET_PHOTOS.map((preset, index) => {
              const selected = photoUrl === preset.url;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setPhotoUrl(preset.url)}
                  aria-pressed={selected}
                  aria-label={`Portrait option ${index + 1}`}
                  className={cn(
                    "relative aspect-[3/4] cursor-pointer overflow-hidden rounded-lg border-2 transition-colors",
                    selected ? "border-crimson-500" : "border-transparent hover:border-ink-400",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- preset portraits come from pravatar. */}
                  <img src={preset.url} alt="" loading="lazy" className="size-full object-cover" />
                  {selected ? (
                    <span className="absolute right-1 bottom-1 grid size-5 place-items-center rounded-full bg-crimson-500 text-white">
                      <Check className="size-3" aria-hidden="true" />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {error ? <ErrorNote message={error} /> : null}

          <div className="flex items-center justify-between gap-3">
            <Button variant="ghost" size="md" onClick={() => setStep(2)}>
              <ArrowLeft aria-hidden="true" />
              Back
            </Button>
            <Button type="submit" size="lg" disabled={saving || uploading}>
              {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              Continue
              <ArrowRight aria-hidden="true" />
            </Button>
          </div>
        </form>
      ) : null}

      {step === 4 ? (
        <div className="rounded-2xl border border-border bg-white p-5 sm:p-6">
          <div className="grid gap-6 sm:grid-cols-[minmax(0,19rem)_1fr] sm:items-start">
            <div>
              <div className="relative mx-auto h-[clamp(23rem,52vh,30rem)] w-full max-w-[19rem]">
                {currentMovie ? (
                  <SwipeCard
                    key={currentMovie.id}
                    movie={currentMovie}
                    depth={0}
                    isTop
                    exitAction={moviePending}
                    onRequestSwipe={requestMovieSwipe}
                    onExitComplete={completeMovieSwipe}
                    onOpenDetails={() => setDetailsMovie(currentMovie)}
                  />
                ) : (
                  <div className="grid size-full place-items-center rounded-2xl border border-border bg-surface p-6 text-center">
                    <div>
                      <p className="text-sm font-semibold text-ink-950">That is the whole batch.</p>
                      <p className="mt-1 text-xs text-ink-600">
                        {likedCount >= MIN_LIKES
                          ? "Finish setup to meet people."
                          : "Reload for more films to like."}
                      </p>
                      {likedCount < MIN_LIKES ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-3"
                          onClick={() => router.refresh()}
                        >
                          <RotateCcw aria-hidden="true" />
                          Reload films
                        </Button>
                      ) : null}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-5 flex items-center justify-center gap-3">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Pass on this film"
                  onClick={() => requestMovieSwipe("pass")}
                  disabled={!currentMovie || Boolean(moviePending)}
                  className="size-13 text-ink-950 hover:border-ink-950 hover:bg-ink-950 hover:text-white"
                >
                  <X className="size-5" aria-hidden="true" />
                </Button>
                <Button
                  variant="primary"
                  size="icon"
                  aria-label="Like this film"
                  onClick={() => requestMovieSwipe("like")}
                  disabled={!currentMovie || Boolean(moviePending)}
                  className="size-13"
                >
                  <Check className="size-5" aria-hidden="true" />
                </Button>
              </div>
              <p className="mt-2 text-center text-xs text-ink-400">
                Swipe right to like · left to skip
              </p>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl bg-surface p-4">
                <p className="text-sm font-semibold text-ink-950">
                  {likedCount} film{likedCount === 1 ? "" : "s"} liked
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-600">
                  {likedCount >= MIN_LIKES
                    ? "Your profile has enough taste to show. You can keep liking films or finish."
                    : `Like ${MIN_LIKES - likedCount} more to finish. People will see these on your card.`}
                </p>
              </div>

              {likedMovies.length > 0 ? (
                <div>
                  <h2 className="text-xs font-semibold tracking-wide text-ink-600 uppercase">
                    On your profile
                  </h2>
                  <ul className="mt-2 divide-y divide-border">
                    {likedMovies.slice(0, 6).map((movie) => (
                      <li key={movie.id} className="flex items-center gap-3 py-2">
                        <div className="h-12 w-8 shrink-0 overflow-hidden rounded bg-ink-950">
                          {movie.posterUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- small local poster preview.
                            <img
                              src={movie.posterUrl}
                              alt=""
                              className="size-full object-cover"
                              loading="lazy"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink-950">{movie.title}</p>
                          <p className="text-xs text-ink-400">{movie.year ?? "TBA"}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {error ? <ErrorNote message={error} /> : null}

              <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
                <Button variant="ghost" size="md" onClick={() => setStep(3)}>
                  <ArrowLeft aria-hidden="true" />
                  Back
                </Button>
                <Button
                  size="lg"
                  onClick={() => void handleFinish()}
                  disabled={!canFinish || saving}
                >
                  {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                  Finish setup
                  <ArrowRight aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {detailsMovie ? (
        <MovieDetailsDialog movie={detailsMovie} onClose={() => setDetailsMovie(null)} />
      ) : null}
    </div>
  );
}

function ChoiceGroup({
  legend,
  options,
  selected,
  onSelect,
}: {
  legend: string;
  options: { value: string; label: string }[];
  selected: string | null;
  onSelect: (value: string) => void;
}) {
  return (
    <fieldset>
      <legend className="text-xs font-medium text-ink-800">{legend}</legend>
      <div role="radiogroup" aria-label={legend} className="mt-2 grid grid-cols-3 gap-2">
        {options.map((option) => {
          const active = selected === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onSelect(option.value)}
              className={cn(
                "h-10 cursor-pointer rounded-lg border text-xs font-medium transition-colors",
                active
                  ? "border-crimson-500 bg-crimson-50 text-crimson-600"
                  : "border-border bg-white text-ink-600 hover:border-ink-400",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function ErrorNote({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-lg bg-crimson-50 px-3 py-2 text-xs text-crimson-600">
      {message}
    </p>
  );
}
