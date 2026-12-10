import type { MetadataRoute } from "next";
import { LEGAL_LAST_UPDATED } from "@/lib/legal";
import { LEGAL_NAV } from "@/lib/legal-nav";
import { absoluteUrl } from "@/lib/site";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Paths that must never appear in the sitemap, even via a bad slug. */
const PRIVATE_PREFIXES = [
  "/admin",
  "/api",
  "/bookings",
  "/request-sent",
  "/offline",
] as const;

export type IndexableVenue = {
  slug: string;
  updatedAt?: string | null;
  isSimulated: boolean;
};

export type IndexableVendor = {
  id: string;
  updatedAt?: string | null;
  isSimulated: boolean;
};

export type IndexableListings = {
  venues: readonly IndexableVenue[];
  vendors: readonly IndexableVendor[];
};

export const EMPTY_LISTINGS: IndexableListings = { venues: [], vendors: [] };

type Entry = MetadataRoute.Sitemap[number];

function isPrivatePath(path: string): boolean {
  return PRIVATE_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

function entry(
  origin: string,
  path: string,
  extras: Pick<Entry, "changeFrequency" | "priority"> & {
    lastModified?: string | null;
  },
): Entry | null {
  if (!path.startsWith("/") || path.includes("..") || isPrivatePath(path)) {
    return null;
  }
  const row: Entry = {
    url: absoluteUrl(origin, path),
    changeFrequency: extras.changeFrequency,
    priority: extras.priority,
  };
  if (typeof extras.lastModified === "string" && extras.lastModified !== "") {
    row.lastModified = extras.lastModified;
  }
  return row;
}

/**
 * `/` is both the home page and the directory of spaces. Legal paths come
 * from the same list the footer renders. Sample listings are omitted.
 * Vendors are published at `/vendors/<id>` only when the id is a UUID.
 */
export function buildSitemap(
  origin: string,
  listings: IndexableListings,
): MetadataRoute.Sitemap {
  const pages: Entry[] = [];

  const home = entry(origin, "/", {
    changeFrequency: "daily",
    priority: 1,
  });
  if (home) pages.push(home);

  for (const item of LEGAL_NAV) {
    const legal = entry(origin, item.href, {
      changeFrequency: "yearly",
      priority: 0.3,
      lastModified: LEGAL_LAST_UPDATED,
    });
    if (legal) pages.push(legal);
  }

  const venues = [...listings.venues]
    .filter((venue) => venue.isSimulated === false && SLUG.test(venue.slug))
    .sort((a, b) => a.slug.localeCompare(b.slug));

  for (const venue of venues) {
    const row = entry(origin, `/venues/${venue.slug}`, {
      changeFrequency: "weekly",
      priority: 0.8,
      lastModified: venue.updatedAt ?? undefined,
    });
    if (row) pages.push(row);
  }

  const vendors = [...listings.vendors]
    .filter((vendor) => vendor.isSimulated === false && UUID.test(vendor.id))
    .sort((a, b) => a.id.localeCompare(b.id));

  for (const vendor of vendors) {
    const row = entry(origin, `/vendors/${vendor.id.toLowerCase()}`, {
      changeFrequency: "weekly",
      priority: 0.5,
      lastModified: vendor.updatedAt ?? undefined,
    });
    if (row) pages.push(row);
  }

  return pages;
}

/**
 * Static pages only when the database is not configured or the read fails.
 * `load` is not called when `live` is false.
 */
export async function sitemapForRequest(options: {
  origin: string;
  live: boolean;
  load: () => Promise<IndexableListings>;
}): Promise<MetadataRoute.Sitemap> {
  if (!options.live) return buildSitemap(options.origin, EMPTY_LISTINGS);

  try {
    return buildSitemap(options.origin, await options.load());
  } catch {
    return buildSitemap(options.origin, EMPTY_LISTINGS);
  }
}
