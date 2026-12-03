import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export async function findBookingId(
  supabase: SupabaseClient<Database>,
  referenceCode: string,
  phone: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("bookings")
    .select("id")
    .eq("reference_code", referenceCode)
    .eq("client_phone", phone)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to look up booking: ${error.message}`);
  }
  return data?.id ?? null;
}