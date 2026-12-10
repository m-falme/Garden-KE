import { describe, expect, it } from "vitest";
import {
  isAllowedImageUrl,
  listingPhoto,
  parseGalleryLines,
  readGallery,
  venueImagesSchema,
  venuePhotoList,
  vendorImageSchema,
} from "@/lib/listing-images";

const LOCAL = "/images/sample/karen-rose-garden-cover.webp";
const STORAGE =
  "https://abcd.supabase.co/storage/v1/object/public/venues/cover.webp";

describe("image URL validation", () => {
  it("accepts a site path and a public storage URL", () => {
    expect(isAllowedImageUrl(LOCAL)).toBe(true);
    expect(isAllowedImageUrl(STORAGE)).toBe(true);
    expect(venueImagesSchema.safeParse({
      id: "00000000-0000-4000-8000-000000000001",
      slug: "karen-rose-garden",
      coverImageUrl: LOCAL,
      coverImageAlt: "Rose beds beside a lawn",
      galleryText: "",
    }).success).toBe(true);
    expect(vendorImageSchema.safeParse({
      id: "00000000-0000-4000-8000-000000000001",
      imageUrl: STORAGE,
      imageAlt: "A DJ at a microphone",
    }).success).toBe(true);
  });

  it("rejects urls the page is not allowed to load", () => {
    for (const url of [
      "",
      "javascript:alert(1)",
      "data:image/svg+xml,hi",
      "//images.example/a.webp",
      "https://images.unsplash.com/photo.jpg",
      "http://abcd.supabase.co/storage/v1/object/public/a.webp",
      "https://abcd.supabase.co.evil.com/storage/v1/object/public/a.webp",
      "https://user:pass@abcd.supabase.co/storage/v1/object/public/a.webp",
      "/images/../secret.webp",
      "/images/sample/a.webp?size=1",
      LOCAL + "#x",
    ]) {
      expect(isAllowedImageUrl(url), url).toBe(false);
    }

    const parsed = venueImagesSchema.safeParse({
      id: "00000000-0000-4000-8000-000000000001",
      slug: "karen-rose-garden",
      coverImageUrl: "https://images.unsplash.com/photo.jpg",
      coverImageAlt: "A garden",
      galleryText: "",
    });
    expect(parsed.success).toBe(false);
  });

  it("requires a description when a photo url is set", () => {
    expect(venueImagesSchema.safeParse({
      id: "00000000-0000-4000-8000-000000000001",
      slug: "karen-rose-garden",
      coverImageUrl: LOCAL,
      coverImageAlt: "",
      galleryText: "",
    }).success).toBe(false);
    expect(vendorImageSchema.safeParse({
      id: "00000000-0000-4000-8000-000000000001",
      imageUrl: "",
      imageAlt: "A description with no photo",
    }).success).toBe(false);
  });

  it("parses gallery lines and drops a bad stored gallery", () => {
    const parsed = parseGalleryLines(
      `${LOCAL} | Rose beds beside a lawn\n\n${STORAGE} | A stored photo`,
    );
    expect(parsed).toEqual({
      ok: true,
      gallery: [
        { url: LOCAL, alt: "Rose beds beside a lawn" },
        { url: STORAGE, alt: "A stored photo" },
      ],
    });
    expect(parseGalleryLines("https://example.com/a.webp | A garden").ok).toBe(false);
    expect(readGallery([{ url: "javascript:alert(1)", alt: "Bad" }])).toEqual([]);
    expect(readGallery("nope")).toEqual([]);
  });
});

describe("listing photo fallback", () => {
  it("uses the placeholder when the url is missing or not allowed", () => {
    expect(listingPhoto(null, "Roses", "Karen Rose Garden")).toBeNull();
    expect(listingPhoto("  ", "Roses", "Karen Rose Garden")).toBeNull();
    expect(listingPhoto("https://example.com/a.webp", "Roses", "Karen")).toBeNull();
  });

  it("keeps a real photo and fills a blank description", () => {
    expect(listingPhoto(LOCAL, "  ", "Karen Rose Garden in Karen")).toEqual({
      src: LOCAL,
      alt: "Karen Rose Garden in Karen",
    });
    expect(listingPhoto(LOCAL, "Rose beds beside a lawn", "Fallback")).toEqual({
      src: LOCAL,
      alt: "Rose beds beside a lawn",
    });
  });

  it("lists the cover first, then gallery photos, without duplicates", () => {
    const photos = venuePhotoList({
      title: "Karen Rose Garden",
      area: "Karen",
      cover_image_url: LOCAL,
      cover_image_alt: "Rose beds beside a lawn",
      gallery: [
        { url: LOCAL, alt: "Same cover again" },
        { url: "/images/sample/karen-rose-garden-1.webp", alt: "A rose arch" },
        { url: "not a url", alt: "Skip me" },
      ],
    });

    expect(photos).toEqual([
      { src: LOCAL, alt: "Rose beds beside a lawn" },
      { src: "/images/sample/karen-rose-garden-1.webp", alt: "A rose arch" },
    ]);
  });
});
