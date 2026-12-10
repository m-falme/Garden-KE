export default function VenueLoading() {
  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <p className="sr-only">Loading space</p>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
        <div className="aspect-[3/2] animate-pulse rounded-3xl bg-muted lg:aspect-[16/10]" />
        <div className="flex flex-col gap-3">
          <div className="h-8 w-3/4 animate-pulse rounded-lg bg-muted" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
          <div className="h-28 animate-pulse rounded-3xl bg-muted" />
        </div>
      </div>
    </div>
  );
}
