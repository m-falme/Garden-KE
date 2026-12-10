import { createPublicClient } from "@/lib/supabase/public";
import type { IndexableListings } from "@/lib/sitemap-entries";

/**
 * Bookable catalogue for the sitemap. Uses the publishable key.
 * Sample rows are returned so the caller can drop them; a database error
 * throws and the sitemap keeps the static pages.
 */
export async function loadBookableListings(): Promise<IndexableListings> {
  const supabase = createPublicClient();
  const [venues, vendors] = await Promise.all([
    supabase
      .from("venues")
      .select("slug, updated_at, is_simulated")
      .eq("status", "active"),
    supabase
      .from("vendors")
      .select("id, updated_at, is_simulated")
      .eq("status", "active"),
  ]);

  if (venues.error) {
    throw new Error(`Failed to load sitemap venues: ${venues.error.message}`);
  }
  if (vendors.error) {
    throw new Error(`Failed to load sitemap vendors: ${vendors.error.message}`);
  }

  return {
    venues: (venues.data ?? []).map((venue) => ({
      slug: venue.slug,
      updatedAt: venue.updated_at,
      isSimulated: venue.is_simulated,
    })),
    vendors: (vendors.data ?? []).map((vendor) => ({
      id: vendor.id,
      updatedAt: vendor.updated_at,
      isSimulated: vendor.is_simulated,
    })),
  };
}
