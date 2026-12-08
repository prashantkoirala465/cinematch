export default function MovieLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl animate-pulse px-5 pt-8 sm:px-8">
      <div className="h-4 w-32 rounded-full bg-ink-800" />
      <div className="mt-8 grid gap-8 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-10">
        <div className="mx-auto aspect-[2/3] w-48 rounded-2xl bg-ink-800 sm:mx-0 sm:w-full" />
        <div className="space-y-4">
          <div className="h-12 w-3/4 rounded-xl bg-ink-800" />
          <div className="h-4 w-40 rounded-full bg-ink-800" />
          <div className="h-24 w-full rounded-xl bg-ink-800" />
          <div className="h-11 w-48 rounded-full bg-ink-800" />
        </div>
      </div>
    </div>
  );
}
