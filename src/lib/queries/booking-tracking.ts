import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { reconcileOpportunistically } from "@/services/daraja-db";
import { expireLapsedQuoteHolds } from "@/services/quote-hold.service";

export async function getBookingTracking(id: string) {
  const supabase = createAdminClient();
  await expireLapsedQuoteHolds(supabase);
  await reconcileOpportunistically(supabase, id);
  const { data, error } = await supabase
    .from("bookings")
    .select(
      "reference_code, status, client_phone, event_date, guest_count, event_type, total_client_kes, deposit_kes, hold_expires_at, venues(title, area), booking_addons(category, fulfillment_type, vendors(name)), payments(kind, status, provider, provider_reference, amount_kes, raw_response, created_at)",
    )
    .eq("id", id)
    .order("created_at", { referencedTable: "payments", ascending: true })
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load booking: ${error.message}`);
  }
  return data;
}