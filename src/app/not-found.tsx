import Link from "next/link";

import { EmptyDeckIllustration } from "@/components/brand/cinema-vectors";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center px-5 py-20 text-center sm:px-8">
      <EmptyDeckIllustration />
      <h1 className="mt-6 text-2xl font-bold text-ink-950">Film not found</h1>
      <p className="mt-2 text-sm text-ink-600">
        This movie isn&apos;t in the catalogue or the link has expired.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex h-10 items-center rounded-lg bg-crimson-500 px-5 text-sm font-semibold text-white transition-colors hover:bg-crimson-600"
      >
        Back to match deck
      </Link>
    </div>
  );
}
