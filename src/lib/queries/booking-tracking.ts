import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { expireLapsedQuoteHolds } from "@/services/quote-hold.service";

export async function getBookingTracking(id: string) {
  const supabase = createAdminClient();
  await expireLapsedQuoteHolds(supabase);
  const { data, error } = await supabase
    .from("bookings")
    .select(
      "reference_code, status, event_date, guest_count, event_type, total_client_kes, deposit_kes, hold_expires_at, venues(title, area), booking_addons(category, fulfillment_type, vendors(name))",
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load booking: ${error.message}`);
  }
  return data;
}