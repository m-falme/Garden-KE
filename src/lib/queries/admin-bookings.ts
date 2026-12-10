import "server-only";
import { z } from "zod";
import type { BookingStatus } from "@/lib/booking-status";
import { createAdminClient } from "@/lib/supabase/admin";
import { expireLapsedQuoteHolds } from "@/services/quote-hold.service";
import type { Json } from "@/types/database";

const LIST_COLUMNS =
  "id, reference_code, status, client_name, event_date, guest_count, total_client_kes, estimated_margin_kes, venues(title)" as const;

const DETAIL_COLUMNS =
  "id, reference_code, status, client_name, client_phone, event_date, guest_count, event_type, total_client_kes, total_internal_cost_kes, estimated_margin_kes, deposit_kes, hold_expires_at, payment_reference, created_at, venues(title, area, owner_private_phone, base_price_kes), booking_addons(id, category, fulfillment_type, client_price_kes, partner_cost_kes, vendors(name, private_phone)), dispatch_logs(id, recipient_type, channel, message_payload, created_at), payments(id, kind, amount_kes, status, provider, provider_reference, idempotency_key, raw_response, created_at)" as const;

export async function listBookings(status: BookingStatus | undefined) {
  const supabase = createAdminClient();
  await expireLapsedQuoteHolds(supabase);
  const query = supabase
    .from("bookings")
    .select(LIST_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(100);

  const { data, error } = status ? await query.eq("status", status) : await query;

  if (error) {
    throw new Error(`Failed to load bookings: ${error.message}`);
  }
  return data;
}

export async function getBookingDetail(id: string) {
  const supabase = createAdminClient();
  await expireLapsedQuoteHolds(supabase);
  const { data, error } = await supabase
    .from("bookings")
    .select(DETAIL_COLUMNS)
    .eq("id", id)
    .order("created_at", { referencedTable: "dispatch_logs", ascending: true })
    .order("created_at", { referencedTable: "payments", ascending: true })
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load booking: ${error.message}`);
  }
  return data;
}

const payloadSchema = z.object({ to: z.string(), body: z.string() });

export function parsePayload(payload: Json): { to: string; body: string } {
  const parsed = payloadSchema.safeParse(payload);
  return parsed.success
    ? parsed.data
    : { to: "unknown", body: JSON.stringify(payload) };
}