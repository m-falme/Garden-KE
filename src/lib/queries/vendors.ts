import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";

const VENDOR_COLUMNS =
  "id, name, description, category, area_coverage, client_price_kes, portfolio_images, image_url, image_alt, is_simulated" as const;

const VENDOR_DETAIL_COLUMNS =
  "id, name, description, category, area_coverage, client_price_kes, image_url, image_alt, is_simulated" as const;

export async function getVendorsForArea(area: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("vendors");

  const { data, error } = await createPublicClient()
    .from("vendors")
    .select(VENDOR_COLUMNS)
    .eq("status", "active")
    .contains("area_coverage", [area])
    .order("client_price_kes", { ascending: true });

  if (error) {
    throw new Error(`Failed to load vendors: ${error.message}`);
  }
  return data;
}

export type PublicVendor = Awaited<ReturnType<typeof getVendorsForArea>>[number];

export async function getActiveVendors() {
  "use cache";
  cacheLife("hours");
  cacheTag("vendors");

  const { data, error } = await createPublicClient()
    .from("vendors")
    .select(VENDOR_COLUMNS)
    .eq("status", "active")
    .order("name", { ascending: true });

  if (error) {
    throw new Error(`Failed to load vendors: ${error.message}`);
  }
  return data ?? [];
}

export async function getActiveVendorIds() {
  "use cache";
  cacheLife("hours");
  cacheTag("vendors");

  const { data, error } = await createPublicClient()
    .from("vendors")
    .select("id")
    .eq("status", "active");

  if (error) {
    throw new Error(`Failed to load vendor ids: ${error.message}`);
  }
  return data;
}

export async function getVendorById(id: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("vendors", `vendor:${id}`);

  const { data, error } = await createPublicClient()
    .from("vendors")
    .select(VENDOR_DETAIL_COLUMNS)
    .eq("status", "active")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load vendor: ${error.message}`);
  }
  return data;
}

export type PublicVendorDetail = NonNullable<
  Awaited<ReturnType<typeof getVendorById>>
>;
