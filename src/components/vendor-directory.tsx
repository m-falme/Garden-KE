"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CARD_IMAGE_SIZES,
  ListingImage,
  ListingPlaceholder,
} from "@/components/listing-image";
import { SampleListingBadge } from "@/components/sample-listing-badge";
import { categoryLabel } from "@/lib/format";
import { listingPhoto } from "@/lib/listing-images";
import { formatKes } from "@/lib/pricing";
import type { PublicVendor } from "@/lib/queries/vendors";

type Category = PublicVendor["category"] | "all";
type Sort = "name" | "price-asc" | "price-desc";

const FILTERS: readonly { value: Category; label: string }[] = [
  { value: "all", label: "All" },
  { value: "sound", label: "Sound and MC" },
  { value: "catering", label: "Catering" },
  { value: "photo", label: "Photography" },
  { value: "tents", label: "Tents" },
];

export function VendorDirectory({ vendors }: { vendors: PublicVendor[] }) {
  const [filter, setFilter] = useState<Category>("all");
  const [sort, setSort] = useState<Sort>("name");
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();

  const visible = useMemo(() => {
    return vendors
      .filter((vendor) => (filter === "all" ? true : vendor.category === filter))
      .filter((vendor) => {
        if (needle === "") return true;
        const areas = vendor.area_coverage.join(" ");
        return `${vendor.name} ${vendor.description} ${areas}`.toLowerCase().includes(needle);
      })
      .sort((left, right) => {
        if (sort === "price-asc") return left.client_price_kes - right.client_price_kes;
        if (sort === "price-desc") return right.client_price_kes - left.client_price_kes;
        return left.name.localeCompare(right.name, "en");
      });
  }, [vendors, filter, needle, sort]);

  const samplesOnly =
    vendors.length > 0 && vendors.every((vendor) => vendor.is_simulated);

  return (
    <div className="mt-4 flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Search
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name or area"
          className="h-12 w-full rounded-xl border bg-card px-4 text-base"
        />
      </label>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div role="group" aria-label="Vendor type" className="flex flex-wrap gap-2">
          {FILTERS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={`h-11 rounded-full border px-4 text-sm font-medium ${
                filter === value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card"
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
            <option value="name">Name</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
          </select>
        </label>
      </div>

      <p className="text-sm text-muted-foreground">
        {visible.length} {visible.length === 1 ? "vendor" : "vendors"}
      </p>
      {samplesOnly && (
        <p className="text-sm text-muted-foreground">
          These are sample listings. You choose a vendor while building an
          event on a space. A sample vendor cannot be booked until real crews
          join, unless this environment is in demo mode.
        </p>
      )}

      {vendors.length === 0 && (
        <p className="rounded-3xl border bg-card p-5 text-sm text-muted-foreground">
          No vendors to show yet. When a crew is published, it will appear here
          with a photo, the areas they cover, and the price.
        </p>
      )}
      {vendors.length > 0 && visible.length === 0 && (
        <div className="rounded-3xl border bg-card p-5">
          <p className="font-heading text-lg font-bold">Nothing matches that search</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setFilter("all");
              setSort("name");
            }}
            className="mt-3 h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            Clear filters
          </button>
        </div>
      )}

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((vendor) => {
          const photo = listingPhoto(vendor.image_url, vendor.image_alt, vendor.name);
          return (
            <li key={vendor.id} className="overflow-hidden rounded-3xl border bg-card">
              <Link href={`/vendors/${vendor.id}`} className="block">
              <div className="relative aspect-[3/2] bg-muted">
                {photo ? (
                  <ListingImage src={photo.src} alt={photo.alt} sizes={CARD_IMAGE_SIZES} />
                ) : (
                  <ListingPlaceholder label={`${vendor.name}. No photo yet.`} />
                )}
                {vendor.is_simulated && (
                  <SampleListingBadge className="absolute bottom-3 left-3 z-10" />
                )}
              </div>
              <div className="flex flex-col gap-2 p-4">
                <h2 className="font-heading text-lg font-bold leading-tight">
                  {vendor.name}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {categoryLabel(vendor.category)}
                  {vendor.area_coverage.length > 0
                    ? ` · ${vendor.area_coverage.join(", ")}`
                    : ""}
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {vendor.description}
                </p>
                <p className="text-[15px] font-semibold">
                  {formatKes(vendor.client_price_kes)}
                </p>
              </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
