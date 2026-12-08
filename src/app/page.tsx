import { ArrowRight, Clock3, Hand, ListChecks } from "lucide-react";

import { GenreChips } from "@/components/deck/genre-chips";
import { SwipeDeck } from "@/components/deck/swipe-deck";
import { toDeckMovie } from "@/features/deck/mappers";
import { isTmdbConfigured } from "@/lib/env";
import { getDiscoverDeck, resolveGenreSlug } from "@/lib/tmdb";

type HomePageProps = {
  searchParams: Promise<{ genre?: string }>;
};

export default async function HomePage({ searchParams }: HomePageProps) {
  const { genre } = await searchParams;
  const activeGenre = resolveGenreSlug(genre);
  const movies = await getDiscoverDeck({ genreId: activeGenre?.id });
  const deck = movies.map(toDeckMovie);

  return (
    <>
      <section className="mx-auto w-full max-w-6xl px-5 pt-10 pb-10 sm:px-8 lg:pt-20">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_23rem] lg:grid-rows-[auto_auto] lg:items-center lg:gap-x-16 lg:gap-y-10">
          <div className="lg:col-start-1 lg:row-start-1">
            <p className="text-xs font-medium tracking-[0.3em] text-ember-400 uppercase">
              Movie night, decided
            </p>

            <h1 className="mt-5 font-display text-[clamp(2.5rem,7vw,5rem)] leading-[0.94] tracking-tight">
              Stop scrolling.
              <br />
              <span className="text-ember-400 italic">Start watching.</span>
            </h1>

            <p className="mt-5 max-w-md text-sm leading-relaxed text-mist-300 sm:text-base">
              A swipe deck for people who spend longer choosing a film than watching one. Pass on
              what you are not in the mood for, keep what you like, and settle tonight in a couple
              of minutes.
            </p>
          </div>

          <div className="w-full min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <SwipeDeck key={activeGenre?.slug ?? "all"} movies={deck} />
          </div>

          <div className="lg:col-start-1 lg:row-start-2">
            <p className="mb-3 text-[11px] tracking-[0.18em] text-mist-500 uppercase">
              Pick a lane
            </p>
            <GenreChips activeSlug={activeGenre?.slug} />

            {!isTmdbConfigured ? (
              <p className="mt-5 max-w-md rounded-xl border border-mist-100/10 bg-ink-900/60 px-3.5 py-2.5 text-xs leading-relaxed text-mist-500">
                Running on the bundled demo catalogue. Add{" "}
                <code className="text-mist-300">TMDB_ACCESS_TOKEN</code> to stream live data.
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        className="mx-auto w-full max-w-6xl scroll-mt-24 px-5 py-14 sm:px-8"
      >
        <div className="mb-8 flex items-end justify-between gap-6">
          <div>
            <p className="text-xs font-medium tracking-[0.3em] text-ember-400 uppercase">
              How it works
            </p>
            <h2 className="mt-3 font-display text-3xl tracking-tight sm:text-4xl">
              Three decisions, no group chat.
            </h2>
          </div>
          <ArrowRight className="hidden size-8 text-mist-500 sm:block" aria-hidden="true" />
        </div>

        <ul className="grid gap-4 sm:grid-cols-3">
          <Step
            icon={<Hand className="size-5" aria-hidden="true" />}
            title="Swipe"
            body="Drag the card, or use the arrow keys. Left passes, right likes, up flags a must-watch."
          />
          <Step
            icon={<ListChecks className="size-5" aria-hidden="true" />}
            title="Shortlist"
            body="Everything you liked stays visible under the deck, so you can change your mind before committing."
          />
          <Step
            icon={<Clock3 className="size-5" aria-hidden="true" />}
            title="Decide"
            body="Open a film for runtime, cast, and where it is streaming, then get on with the evening."
          />
        </ul>
      </section>
    </>
  );
}

function Step({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <li className="rounded-2xl border border-mist-100/8 bg-ink-900/50 p-6">
      <span className="grid size-10 place-items-center rounded-full bg-ember-500/10 text-ember-400">
        {icon}
      </span>
      <h3 className="mt-4 font-display text-xl">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-mist-400">{body}</p>
    </li>
  );
}
