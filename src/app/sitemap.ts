import { connection } from "next/server";
import { hasLivePublicSupabase } from "@/lib/env";
import { loadBookableListings } from "@/lib/queries/indexable-listings";
import {
  EMPTY_LISTINGS,
  sitemapForRequest,
  type IndexableListings,
} from "@/lib/sitemap-entries";
import { getSiteUrl } from "@/lib/site";

async function listingsAtRequest(): Promise<IndexableListings> {
  await connection();
  return loadBookableListings();
}

export default async function sitemap() {
  const origin = getSiteUrl().origin;
  if (!hasLivePublicSupabase()) {
    return sitemapForRequest({
      origin,
      live: false,
      load: async () => EMPTY_LISTINGS,
    });
  }

  return sitemapForRequest({
    origin,
    live: true,
    load: listingsAtRequest,
  });
}
