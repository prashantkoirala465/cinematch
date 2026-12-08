"use client";

import { RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center px-5 py-24 text-center sm:px-8">
      <p className="text-xs font-medium tracking-[0.3em] text-ember-400 uppercase">
        Something broke
      </p>
      <h1 className="mt-4 font-display text-4xl">The projector jammed.</h1>
      <p className="mt-3 text-sm leading-relaxed text-mist-400">
        A request failed while loading this page. Trying again usually clears it.
      </p>
      <Button onClick={reset} className="mt-8">
        <RotateCcw aria-hidden="true" />
        Try again
      </Button>
    </div>
  );
}
