import { VendorDirectory } from "@/components/vendor-directory";
import { hasLivePublicSupabase } from "@/lib/env";
import { getActiveVendors } from "@/lib/queries/vendors";
import { publicPageMetadata } from "@/lib/site";

export const metadata = publicPageMetadata({
  title: "Vendors",
  description:
    "Sound, catering, and photography you can add when you request a Bustani space.",
  path: "/vendors",
});

export default async function VendorsPage() {
  const vendors = hasLivePublicSupabase() ? await getActiveVendors() : [];

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6">
      <h1 className="font-heading text-title font-bold tracking-tight">Vendors</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        These crews can be added while you build an event on a space. The price
        is what you pay. You pick them on the space, not from this page.
      </p>
      <VendorDirectory vendors={vendors} />
    </main>
  );
}
