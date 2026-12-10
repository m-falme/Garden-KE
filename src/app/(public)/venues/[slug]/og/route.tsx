import { ImageResponse } from "next/og";
import { hasLivePublicSupabase } from "@/lib/env";
import { formatKes } from "@/lib/pricing";
import { defaultOgCard, OG_SIZE, venueOgCard } from "@/lib/og-card";
import { getVenueBySlug } from "@/lib/queries/venues";

const PUBLIC_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  return new ImageResponse(await venueCard(slug), { ...OG_SIZE });
}

async function venueCard(slug: string) {
  if (!hasLivePublicSupabase() || !PUBLIC_SLUG.test(slug)) {
    return defaultOgCard();
  }

  try {
    const venue = await getVenueBySlug(slug);
    if (!venue) return defaultOgCard();
    return venueOgCard({
      title: venue.title,
      area: venue.area,
      priceLabel: `From ${formatKes(venue.base_price_kes)} / day`,
      sample: venue.is_simulated,
    });
  } catch {
    return defaultOgCard();
  }
}
