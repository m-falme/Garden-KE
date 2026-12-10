"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { VenueCard } from "@/components/venue-card";
import type { PublicVenue } from "@/lib/queries/venues";
import { SPACE_LABELS } from "@/lib/venue-display";

type SpaceType = PublicVenue["space_type"];
type Filter = "all" | SpaceType;
type Sort = "name" | "price-asc" | "price-desc" | "capacity";

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "garden", label: "Garden" },
  { value: "backyard", label: "Backyard" },
  { value: "lawn", label: "Lawn" },
  { value: "courtyard", label: "Courtyard" },
];

const SORTS: readonly { value: Sort; label: string }[] = [
  { value: "name", label: "Name" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "capacity", label: "Capacity" },
];

function compareVenues(sort: Sort, left: PublicVenue, right: PublicVenue): number {
  if (sort === "price-asc") return left.base_price_kes - right.base_price_kes;
  if (sort === "price-desc") return right.base_price_kes - left.base_price_kes;
  if (sort === "capacity") return right.capacity_max - left.capacity_max;
  return left.title.localeCompare(right.title, "en");
}

export function ExploreView({
  venues,
  sampleBookingsClosed = false,
}: {
  venues: PublicVenue[];
  sampleBookingsClosed?: boolean;
}) {
  const params = useSearchParams();
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("name");
  const [query, setQuery] = useState(params.get("q") ?? "");

  const needle = query.trim().toLowerCase();
  const visible = useMemo(() => {
    return venues
      .filter((venue) => (filter === "all" ? true : venue.space_type === filter))
      .filter((venue) => {
        if (needle === "") return true;
        const haystack = `${venue.title} ${venue.area} ${SPACE_LABELS[venue.space_type]}`.toLowerCase();
        return haystack.includes(needle);
      })
      .sort((left, right) => compareVenues(sort, left, right));
  }, [venues, filter, needle, sort]);

  const showFeatured =
    filter === "all" && needle === "" && sort === "name";
  const featured = showFeatured
    ? venues.filter((venue) => venue.cover_image_url).slice(0, 3)
    : [];
  const samplesOnly =
    sampleBookingsClosed &&
    venues.length > 0 &&
    venues.every((venue) => venue.is_simulated);

  return (
    <section
      id="spaces"
      aria-labelledby="spaces-heading"
      className="mx-auto mt-10 w-full max-w-6xl scroll-mt-20 px-4 sm:px-6"
    >
      <div className="flex flex-col gap-1">
        <h2 id="spaces-heading" className="font-heading text-title font-bold tracking-tight">
          Spaces
        </h2>
        <p className="text-sm text-muted-foreground">
          Gardens, lawns, backyards, and courtyards. Prices are per day, in
          Kenyan shillings.
        </p>
      </div>

      <div className="mt-4 flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Search
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Karen, lawn, courtyard"
            className="h-12 w-full rounded-xl border bg-card px-4 text-base"
          />
        </label>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div
            role="group"
            aria-label="Space type"
            className="flex flex-wrap gap-2"
          >
            {FILTERS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={`h-11 rounded-full border px-4 text-sm font-medium ${
                  filter === value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-card text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1.5 text-sm font-medium sm:min-w-52">
            Sort
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as Sort)}
              className="h-12 rounded-xl border bg-card px-3 text-base"
            >
              {SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <p className="mt-4 text-sm text-muted-foreground">
        {visible.length} {visible.length === 1 ? "space" : "spaces"}
      </p>
      {samplesOnly && (
        <p className="mt-2 text-sm text-muted-foreground">
          These are sample listings, so you can look around. Bookings are
          closed until real hosts join.
        </p>
      )}

      {venues.length === 0 && (
        <EmptyState
          title="No spaces to show yet"
          body="When a host publishes a garden, it will appear here with a photo, the area, how many guests it holds, and the price per day."
        />
      )}

      {venues.length > 0 && visible.length === 0 && (
        <EmptyState
          title="Nothing matches that search"
          body="Try another area or space type, or clear the filters."
          action={
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFilter("all");
                setSort("name");
              }}
              className="h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
            >
              Clear filters
            </button>
          }
        />
      )}

      {featured.length > 0 && (
        <div className="mt-4">
          <h3 className="font-heading text-lg font-bold">Featured</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Spaces that have a cover photo. Sample listings stay marked.
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((venue, index) => (
              <VenueCard key={venue.id} venue={venue} preload={index === 0} />
            ))}
          </div>
        </div>
      )}

      {visible.length > 0 && (
        <div className="mt-6">
          {featured.length > 0 && (
            <h3 className="font-heading text-lg font-bold">All spaces</h3>
          )}
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((venue) => (
              <VenueCard key={venue.id} venue={venue} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="mt-4 flex flex-col items-start gap-3 rounded-3xl border bg-card p-5">
      <p className="font-heading text-lg font-bold">{title}</p>
      <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">
        {body}
      </p>
      {action}
    </div>
  );
}
