import type { Metadata } from "next";
import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH, OG_LOCALE, SITE_NAME } from "@/lib/brand";
import { formatKes } from "@/lib/pricing";
import { DEFAULT_OG_IMAGE, NOINDEX } from "@/lib/site";

export type ListingImageSource = {
  coverImageUrl?: string | null;
  images?: readonly string[] | null;
};

export type VenueListingMeta = ListingImageSource & {
  slug: string;
  title: string;
  description: string;
  area: string;
  basePriceKes: number;
  isSimulated: boolean;
};

export type VendorListingMeta = {
  id: string;
  name: string;
  description: string;
  areaLabel: string;
  priceKes: number;
  isSimulated: boolean;
};

const ABSOLUTE_HTTP = /^https?:\/\//i;

export function readOptionalString(record: object, key: string): string | null {
  if (!(key in record)) return null;
  const value = (record as Record<string, unknown>)[key];
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function asImageUrl(value: unknown, origin?: string): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed === "" || trimmed.startsWith("//")) return null;

  if (ABSOLUTE_HTTP.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      if (url.protocol !== "https:" && url.protocol !== "http:") return null;
      return url.href;
    } catch {
      return null;
    }
  }

  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  if (!origin) return trimmed;
  try {
    return new URL(trimmed, origin.endsWith("/") ? origin : `${origin}/`).href;
  } catch {
    return null;
  }
}

/**
 * Prefer a cover photo when that column is present, then the first public
 * image. Missing, empty, or non-http values fall through so callers can use
 * the generated Open Graph image.
 */
export function listingImageUrl(
  source: ListingImageSource,
  origin?: string,
): string | null {
  const cover = asImageUrl(source.coverImageUrl, origin);
  if (cover) return cover;

  for (const image of source.images ?? []) {
    const url = asImageUrl(image, origin);
    if (url) return url;
  }
  return null;
}

export function shortText(text: string, max: number): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= max) return normalized.replace(/[.]+$/, "");
  const slice = normalized.slice(0, max);
  const cut = slice.lastIndexOf(" ");
  const base = (cut > 40 ? slice.slice(0, cut) : slice).trimEnd();
  return base.replace(/[.]+$/, "");
}

export function listingDescription(input: {
  area: string;
  description: string;
  priceKes: number;
  sample: boolean;
  priceSuffix?: string;
}): string {
  const price = `From ${formatKes(input.priceKes)}${input.priceSuffix ?? ""}`;
  const summary = shortText(input.description, 110);
  const body = [input.area, summary, price].filter((part) => part !== "").join(". ");
  return input.sample ? `Sample listing. ${body}` : body;
}

function socialImage(
  source: ListingImageSource,
  generatedPath: string,
  alt: string,
): { url: string; alt: string; width?: number; height?: number } {
  const photo = listingImageUrl(source);
  if (photo) return { url: photo, alt };
  return {
    url: generatedPath,
    alt,
    width: OG_IMAGE_WIDTH,
    height: OG_IMAGE_HEIGHT,
  };
}

export function venuePageMetadata(venue: VenueListingMeta): Metadata {
  const path = `/venues/${venue.slug}`;
  const area = `${venue.area}, Nairobi`;
  const description = listingDescription({
    area,
    description: venue.description,
    priceKes: venue.basePriceKes,
    sample: venue.isSimulated,
    priceSuffix: " / day",
  });
  const alt = `${venue.title} in ${venue.area}, Nairobi`;
  const image = socialImage(venue, `${path}/og`, alt);

  return {
    title: venue.title,
    description,
    alternates: { canonical: path },
    robots: venue.isSimulated ? NOINDEX : { index: true, follow: true },
    openGraph: {
      type: "website",
      locale: OG_LOCALE,
      siteName: SITE_NAME,
      url: path,
      title: venue.title,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: venue.title,
      description,
      images: [image.url],
    },
  };
}

export function vendorPageMetadata(vendor: VendorListingMeta): Metadata {
  const path = `/vendors/${vendor.id}`;
  const description = listingDescription({
    area: vendor.areaLabel,
    description: vendor.description,
    priceKes: vendor.priceKes,
    sample: vendor.isSimulated,
  });

  return {
    title: vendor.name,
    description,
    alternates: { canonical: path },
    robots: vendor.isSimulated ? NOINDEX : { index: true, follow: true },
    openGraph: {
      type: "website",
      locale: OG_LOCALE,
      siteName: SITE_NAME,
      url: path,
      title: vendor.name,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: vendor.name,
      description,
      images: [DEFAULT_OG_IMAGE.url],
    },
  };
}

export function venueJsonLd(
  venue: VenueListingMeta,
  origin: string,
): Record<string, unknown> {
  const image = listingImageUrl(venue, origin);
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "EventVenue",
    name: venue.title,
    description: venue.description,
    url: absoluteVenueUrl(origin, venue.slug),
    address: {
      "@type": "PostalAddress",
      addressLocality: venue.area,
      addressRegion: "Nairobi",
      addressCountry: "KE",
    },
    priceRange: `From ${formatKes(venue.basePriceKes)}`,
  };
  if (image) data.image = image;
  return data;
}

function absoluteVenueUrl(origin: string, slug: string): string {
  const base = origin.endsWith("/") ? origin : `${origin}/`;
  return new URL(`/venues/${slug}`, base).href;
}

export function jsonLdHtml(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function vendorAreaLabel(areas: readonly string[]): string {
  const names = areas.map((area) => area.trim()).filter((area) => area !== "");
  if (names.length === 0) return "Nairobi";
  if (names.length === 1) return names[0] ?? "Nairobi";
  const last = names[names.length - 1];
  return `${names.slice(0, -1).join(", ")} and ${last}`;
}

export function venueListingFromRow(venue: {
  slug: string;
  title: string;
  description: string;
  area: string;
  base_price_kes: number;
  is_simulated: boolean;
  images: readonly string[] | null;
} & object): VenueListingMeta {
  return {
    slug: venue.slug,
    title: venue.title,
    description: venue.description,
    area: venue.area,
    basePriceKes: venue.base_price_kes,
    isSimulated: venue.is_simulated,
    images: venue.images,
    coverImageUrl: readOptionalString(venue, "cover_image_url"),
  };
}
