import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export async function getBookingTracking(id: string) {
  const { data, error } = await createAdminClient()
    .from("bookings")
    .select(
      "reference_code, status, event_date, guest_count, event_type, total_client_kes, deposit_kes, venues(title, area), booking_addons(category, fulfillment_type, vendors(name))",
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load booking: ${error.message}`);
  }
  return data;
}