import { z } from "zod";

const MAX_URL_LENGTH = 500;
const MAX_ALT_LENGTH = 300;
const MAX_GALLERY = 8;

const LOCAL_IMAGE =
  /^\/images\/[a-z0-9][a-z0-9/_-]*\.(webp|jpe?g|png|avif)$/i;

export type GalleryImage = { url: string; alt: string };

export type ListingPhoto = { src: string; alt: string };

// Site paths under /images, or a public Supabase Storage object. Anything else
// would need a new remote host in next.config and in the content security policy.
export function isAllowedImageUrl(value: string): boolean {
  if (value.length === 0 || value.length > MAX_URL_LENGTH) return false;
  if (value.includes("\\") || value.includes("?") || value.includes("#")) {
    return false;
  }
  if (/%2e|%2f|%5c/i.test(value)) return false;

  if (!value.startsWith("https://")) {
    if (value.includes("//")) return false;
    return LOCAL_IMAGE.test(value);
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.username !== "" || url.password !== "") return false;
  if (url.port !== "" || url.search !== "" || url.hash !== "") return false;

  const host = url.hostname.toLowerCase();
  const parts = host.split(".");
  if (parts.length !== 3 || parts[1] !== "supabase" || parts[2] !== "co") {
    return false;
  }
  if (!/^[a-z0-9-]+$/.test(parts[0] ?? "")) return false;
  return url.pathname.startsWith("/storage/v1/object/public/");
}

export function listingPhoto(
  url: string | null | undefined,
  alt: string | null | undefined,
  fallbackAlt: string,
): ListingPhoto | null {
  const src = url?.trim() ?? "";
  if (!isAllowedImageUrl(src)) return null;
  const text = alt?.trim() ?? "";
  return { src, alt: text === "" ? fallbackAlt : text };
}

const galleryEntrySchema = z.object({
  url: z.string().trim().min(1).max(MAX_URL_LENGTH),
  alt: z.string().trim().min(1).max(MAX_ALT_LENGTH),
});

export function readGallery(value: unknown): GalleryImage[] {
  const parsed = z.array(galleryEntrySchema).max(MAX_GALLERY).safeParse(value);
  if (!parsed.success) return [];
  return parsed.data.filter((item) => isAllowedImageUrl(item.url));
}

export function parseGalleryLines(
  text: string,
): { ok: true; gallery: GalleryImage[] } | { ok: false; error: string } {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
  if (lines.length > MAX_GALLERY) {
    return { ok: false, error: `Use at most ${MAX_GALLERY} gallery photos.` };
  }

  const gallery: GalleryImage[] = [];
  for (const line of lines) {
    const splitAt = line.indexOf("|");
    if (splitAt === -1) {
      return {
        ok: false,
        error: "Each gallery line needs a URL, a vertical bar, and a description.",
      };
    }
    const url = line.slice(0, splitAt).trim();
    const alt = line.slice(splitAt + 1).trim();
    if (!isAllowedImageUrl(url)) {
      return {
        ok: false,
        error:
          "Gallery photos must be a path under /images or a public Supabase Storage URL.",
      };
    }
    const parsed = galleryEntrySchema.safeParse({ url, alt });
    if (!parsed.success) {
      return {
        ok: false,
        error: "Each gallery photo needs a short description.",
      };
    }
    gallery.push(parsed.data);
  }
  return { ok: true, gallery };
}

function pairImageFields(
  url: string,
  alt: string,
  ctx: z.RefinementCtx,
  urlPath: string,
  altPath: string,
) {
  if (url !== "" && !isAllowedImageUrl(url)) {
    ctx.addIssue({
      code: "custom",
      path: [urlPath],
      message:
        "Use a path under /images or a public Supabase Storage URL.",
    });
  }
  if (url !== "" && alt === "") {
    ctx.addIssue({
      code: "custom",
      path: [altPath],
      message: "Add a short description of the photo.",
    });
  }
  if (url === "" && alt !== "") {
    ctx.addIssue({
      code: "custom",
      path: [urlPath],
      message: "Add the photo URL, or clear the description.",
    });
  }
}

export const venueImagesSchema = z
  .object({
    id: z.uuid(),
    slug: z.string().trim().min(1).max(120),
    coverImageUrl: z.string().trim().max(MAX_URL_LENGTH),
    coverImageAlt: z.string().trim().max(MAX_ALT_LENGTH),
    galleryText: z.string().max(4000),
  })
  .superRefine((value, ctx) => {
    pairImageFields(
      value.coverImageUrl,
      value.coverImageAlt,
      ctx,
      "coverImageUrl",
      "coverImageAlt",
    );
  });

export const vendorImageSchema = z
  .object({
    id: z.uuid(),
    imageUrl: z.string().trim().max(MAX_URL_LENGTH),
    imageAlt: z.string().trim().max(MAX_ALT_LENGTH),
  })
  .superRefine((value, ctx) => {
    pairImageFields(value.imageUrl, value.imageAlt, ctx, "imageUrl", "imageAlt");
  });

export function venuePhotoList(input: {
  title: string;
  area: string;
  cover_image_url: string | null;
  cover_image_alt: string | null;
  gallery: readonly GalleryImage[];
}): ListingPhoto[] {
  const photos: ListingPhoto[] = [];
  const cover = listingPhoto(
    input.cover_image_url,
    input.cover_image_alt,
    `${input.title} in ${input.area}`,
  );
  if (cover) photos.push(cover);
  for (const item of input.gallery) {
    const photo = listingPhoto(item.url, item.alt, input.title);
    if (!photo) continue;
    if (photos.some((existing) => existing.src === photo.src)) continue;
    photos.push(photo);
  }
  return photos;
}
