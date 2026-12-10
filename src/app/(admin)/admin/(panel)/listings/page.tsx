import type { Metadata } from "next";
import {
  VendorImageForm,
  VenueImageForm,
} from "@/components/admin/listing-image-form";
import { requireAdmin } from "@/lib/auth/admin";
import { readGallery } from "@/lib/listing-images";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Listing photos" };

export default async function AdminListingsPage() {
  await requireAdmin();
  const supabase = createAdminClient();

  const [venuesResult, vendorsResult] = await Promise.all([
    supabase
      .from("venues")
      .select(
        "id, slug, title, is_simulated, cover_image_url, cover_image_alt, gallery",
      )
      .order("title", { ascending: true }),
    supabase
      .from("vendors")
      .select("id, name, is_simulated, image_url, image_alt")
      .order("name", { ascending: true }),
  ]);

  if (venuesResult.error) {
    throw new Error(`Failed to load venues: ${venuesResult.error.message}`);
  }
  if (vendorsResult.error) {
    throw new Error(`Failed to load vendors: ${vendorsResult.error.message}`);
  }

  return (
    <main className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-bold">Listing photos</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Set a cover and gallery for each space, and one photo for each vendor.
          Leave a URL blank to show the Bustani placeholder. File upload to
          Supabase Storage is a follow-up.
        </p>
      </div>
      <section className="flex flex-col gap-4" aria-labelledby="venue-photos">
        <h2 id="venue-photos" className="font-heading text-xl font-bold">
          Spaces
        </h2>
        {venuesResult.data.map((venue) => (
          <VenueImageForm
            key={venue.id}
            id={venue.id}
            slug={venue.slug}
            title={venue.title}
            isSimulated={venue.is_simulated}
            coverImageUrl={venue.cover_image_url ?? ""}
            coverImageAlt={venue.cover_image_alt ?? ""}
            gallery={readGallery(venue.gallery)}
          />
        ))}
      </section>
      <section className="flex flex-col gap-4" aria-labelledby="vendor-photos">
        <h2 id="vendor-photos" className="font-heading text-xl font-bold">
          Vendors
        </h2>
        {vendorsResult.data.map((vendor) => (
          <VendorImageForm
            key={vendor.id}
            id={vendor.id}
            name={vendor.name}
            isSimulated={vendor.is_simulated}
            imageUrl={vendor.image_url ?? ""}
            imageAlt={vendor.image_alt ?? ""}
          />
        ))}
      </section>
    </main>
  );
}
