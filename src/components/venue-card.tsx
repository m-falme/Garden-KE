import Link from "next/link";
import {
  CARD_IMAGE_SIZES,
  ListingImage,
  ListingPlaceholder,
} from "@/components/listing-image";
import { SampleListingBadge } from "@/components/sample-listing-badge";
import { SaveButton } from "@/components/save-button";
import { listingPhoto } from "@/lib/listing-images";
import type { PublicVenue } from "@/lib/queries/venues";
import { SPACE_LABELS, getTags } from "@/lib/venue-display";

export function VenueCard({
  venue,
  preload = false,
}: {
  venue: PublicVenue;
  preload?: boolean;
}) {
  const photo = listingPhoto(
    venue.cover_image_url,
    venue.cover_image_alt,
    `${venue.title} in ${venue.area}`,
  );

  return (
    <div className="relative">
      <Link
        href={`/venues/${venue.slug}`}
        className="block overflow-hidden rounded-3xl border bg-card text-card-foreground"
      >
        <div className="relative aspect-[3/2] overflow-hidden bg-muted">
          {photo ? (
            <ListingImage
              src={photo.src}
              alt={photo.alt}
              sizes={CARD_IMAGE_SIZES}
              preload={preload}
            />
          ) : (
            <ListingPlaceholder label={`${venue.title}. No photo yet.`} />
          )}
          <span className="absolute left-3 top-3 z-10 rounded-full bg-background px-3 py-1 text-xs font-semibold text-primary">
            {SPACE_LABELS[venue.space_type]}
          </span>
          {venue.is_simulated && (
            <SampleListingBadge className="absolute bottom-3 left-3 z-10" />
          )}
        </div>
        <div className="flex flex-col gap-2.5 p-4">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-heading text-lg font-bold leading-tight">
              {venue.title}
            </h3>
            <p className="whitespace-nowrap text-[15px] font-semibold">
              KES {venue.base_price_kes.toLocaleString("en-KE")}
              <span className="text-xs font-normal text-muted-foreground">
                {" "}
                / day
              </span>
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            {venue.area} · up to {venue.capacity_max} guests
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {getTags(venue)
              .slice(0, 3)
              .map((tag) => (
                <li
                  key={tag}
                  className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground"
                >
                  {tag}
                </li>
              ))}
          </ul>
        </div>
      </Link>
      <SaveButton
        slug={venue.slug}
        title={venue.title}
        className="absolute right-3 top-3 z-10"
      />
    </div>
  );
}