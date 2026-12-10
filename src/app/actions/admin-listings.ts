"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth/admin";
import {
  parseGalleryLines,
  vendorImageSchema,
  venueImagesSchema,
} from "@/lib/listing-images";
import { createAdminClient } from "@/lib/supabase/admin";

export type ListingImageActionResult =
  | { ok: true }
  | { ok: false; error: string };

export async function updateVenueImages(
  input: unknown,
): Promise<ListingImageActionResult> {
  await requireAdmin();

  const parsed = venueImagesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Check the photo fields.",
    };
  }

  const gallery = parseGalleryLines(parsed.data.galleryText);
  if (!gallery.ok) return { ok: false, error: gallery.error };

  const { error } = await createAdminClient()
    .from("venues")
    .update({
      cover_image_url: emptyToNull(parsed.data.coverImageUrl),
      cover_image_alt: emptyToNull(parsed.data.coverImageAlt),
      gallery: gallery.gallery,
    })
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, error: "Could not save the venue photos. Try again." };
  }

  updateTag("venues");
  updateTag(`venue:${parsed.data.slug}`);
  revalidatePath("/");
  revalidatePath(`/venues/${parsed.data.slug}`);
  revalidatePath("/admin/listings");
  return { ok: true };
}

export async function updateVendorImage(
  input: unknown,
): Promise<ListingImageActionResult> {
  await requireAdmin();

  const parsed = vendorImageSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Check the photo fields.",
    };
  }

  const { error } = await createAdminClient()
    .from("vendors")
    .update({
      image_url: emptyToNull(parsed.data.imageUrl),
      image_alt: emptyToNull(parsed.data.imageAlt),
    })
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, error: "Could not save the vendor photo. Try again." };
  }

  updateTag("vendors");
  revalidatePath("/admin/listings");
  return { ok: true };
}

function emptyToNull(value: string): string | null {
  return value === "" ? null : value;
}
