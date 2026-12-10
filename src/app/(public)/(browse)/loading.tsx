import { ListingSkeleton } from "@/components/listing-skeleton";

export default function BrowseLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6">
      <div className="h-10 w-48 animate-pulse rounded-lg bg-muted" />
      <div className="mt-3 h-4 w-72 animate-pulse rounded bg-muted" />
      <div className="mt-6">
        <ListingSkeleton />
      </div>
    </div>
  );
}
