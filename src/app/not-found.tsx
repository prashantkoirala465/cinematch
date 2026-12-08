import { Film } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center px-5 py-24 text-center sm:px-8">
      <span className="grid size-14 place-items-center rounded-full bg-ink-800 text-mist-400">
        <Film className="size-6" aria-hidden="true" />
      </span>
      <h1 className="mt-6 font-display text-4xl">That reel is missing.</h1>
      <p className="mt-3 text-sm leading-relaxed text-mist-400">
        The film you are looking for is not in this catalogue, or the link is out of date.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex h-11 items-center rounded-full bg-ember-500 px-5 text-sm font-medium text-ink-950 transition-colors hover:bg-ember-400"
      >
        Back to the deck
      </Link>
    </div>
  );
}
