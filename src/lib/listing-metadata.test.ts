import { describe, expect, it } from "vitest";
import { formatKes } from "@/lib/pricing";
import {
  jsonLdHtml,
  listingImageUrl,
  venueJsonLd,
  venuePageMetadata,
  type VenueListingMeta,
} from "@/lib/listing-metadata";

const VENUE: VenueListingMeta = {
  slug: "karen-rose-garden",
  title: "Karen Rose Garden",
  description:
    "A walled rose garden with mature trees and a wide central lawn, suited to graduations.",
  area: "Karen",
  basePriceKes: 35000,
  isSimulated: false,
  images: [],
};

describe("venue metadata", () => {
  it("names the space, the area, and the price from", () => {
    const metadata = venuePageMetadata(VENUE);
    const description = String(metadata.description);

    expect(metadata.title).toBe("Karen Rose Garden");
    expect(metadata.alternates).toEqual({ canonical: "/venues/karen-rose-garden" });
    expect(description).toContain("Karen, Nairobi");
    expect(description).toContain("walled rose garden");
    expect(description).toContain(`From ${formatKes(35000)} / day`);
    expect(metadata.robots).toEqual({ index: true, follow: true });
  });

  it("uses the generated Open Graph image when no cover exists", () => {
    const metadata = venuePageMetadata({
      ...VENUE,
      coverImageUrl: "   ",
      images: ["", "not a url"],
    });
    const images = metadata.openGraph?.images;
    const image = Array.isArray(images) ? images[0] : images;

    expect(image).toMatchObject({
      url: "/venues/karen-rose-garden/og",
      width: 1200,
      height: 630,
    });
    expect(metadata.twitter?.images).toEqual(["/venues/karen-rose-garden/og"]);
  });

  it("prefers an allowed cover photo and otherwise the first allowed image", () => {
    const cover = "/images/sample/karen-rose-garden-cover.webp";
    const stored =
      "https://abcd.supabase.co/storage/v1/object/public/photos/lawn.jpg";

    expect(
      listingImageUrl({
        coverImageUrl: cover,
        images: [stored],
      }),
    ).toBe(cover);

    expect(
      listingImageUrl({
        coverImageUrl: "https://cdn.example.com/cover.jpg",
        images: ["javascript:alert(1)", stored],
      }),
    ).toBe(stored);

    const metadata = venuePageMetadata({
      ...VENUE,
      coverImageUrl: cover,
    });
    const images = metadata.openGraph?.images;
    const image = Array.isArray(images) ? images[0] : images;
    expect(image).toMatchObject({ url: cover });
  });

  it("hides sample listings from search", () => {
    const metadata = venuePageMetadata({ ...VENUE, isSimulated: true });
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(String(metadata.description)).toContain("Sample listing");
  });
});

describe("venue structured data", () => {
  it("describes the place without ratings or reviews", () => {
    const data = venueJsonLd(VENUE, "https://bustani.example.com");

    expect(data["@type"]).toBe("EventVenue");
    expect(data.name).toBe("Karen Rose Garden");
    expect(data.priceRange).toBe(`From ${formatKes(35000)}`);
    expect(data.address).toMatchObject({
      addressLocality: "Karen",
      addressRegion: "Nairobi",
      addressCountry: "KE",
    });
    expect(data.image).toBeUndefined();
    expect(venueJsonLd({ ...VENUE, area: "Naivasha" }, "https://bustani.example.com").address).toMatchObject({
      addressLocality: "Naivasha",
      addressRegion: "Nakuru",
    });
    expect(String(venuePageMetadata({ ...VENUE, area: "Naivasha" }).description)).toContain(
      "Naivasha",
    );
    expect(String(venuePageMetadata({ ...VENUE, area: "Naivasha" }).description)).not.toContain(
      "Naivasha, Nairobi",
    );
    expect(JSON.stringify(data)).not.toMatch(/aggregateRating|review/i);

    const withPhoto = venueJsonLd(
      {
        ...VENUE,
        images: ["/images/sample/karen-rose-garden-cover.webp"],
      },
      "https://bustani.example.com",
    );
    expect(withPhoto.image).toBe(
      "https://bustani.example.com/images/sample/karen-rose-garden-cover.webp",
    );
  });

  it("escapes markup in the JSON-LD script", () => {
    const html = jsonLdHtml(
      venueJsonLd(
        { ...VENUE, description: "</script><script>alert(1)</script>" },
        "https://bustani.example.com",
      ),
    );
    expect(html).not.toContain("</script>");
    expect(html).toContain("\\u003c");
  });
});
