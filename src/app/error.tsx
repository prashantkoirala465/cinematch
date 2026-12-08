"use client";

import { RotateCcw } from "lucide-react";

import { EmptyDeckIllustration } from "@/components/brand/cinema-vectors";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center px-5 py-20 text-center sm:px-8">
      <EmptyDeckIllustration />
      <h1 className="mt-6 text-2xl font-bold text-ink-950">Could not load movies right now</h1>
      <p className="mt-2 text-sm text-ink-600">
        A request timed out while loading the deck. Try refreshing to deal a new set.
      </p>
      <Button onClick={reset} className="mt-6">
        <RotateCcw aria-hidden="true" />
        Try again
      </Button>
    </div>
  );
}
