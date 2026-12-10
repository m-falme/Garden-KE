import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { BookingRequest } from "@/lib/booking-schema";
import { DATE_TOO_SOON_MESSAGE, isBookableEventDate } from "@/lib/booking-policy";
import {
  ADDON_CATEGORIES,
  ADDON_LABELS,
  getAddonOptions,
  isSameChoice,
  missingRequiredAddon,
} from "@/lib/pricing";

import {
  allowSampleBookings,
  SAMPLE_BOOKING_ERROR,
} from "@/lib/sample-bookings";
import {
  CLIENT_DATE_TAKEN_MESSAGE,
  isDateAvailable,
} from "@/services/availability.service";

import type { DispatchMessage } from "@/services/dispatch.service";
import type { Database, Json } from "@/types/database";

type Supabase = SupabaseClient<Database>;
type VenueRow = Database["public"]["Tables"]["venues"]["Row"];
type VendorRow = Database["public"]["Tables"]["vendors"]["Row"];
type AddonInsert = Database["public"]["Tables"]["booking_addons"]["Insert"];
type AddonDraft = Omit<AddonInsert, "booking_id">;

export type CreateBookingResult =
  | {
      ok: true;
      bookingId: string;
      referenceCode: string;
      totalClientKes: number;
      hasSeparatelyPricedItems: boolean;
    }
  | { ok: false; error: string };

const createdBookingSchema = z.object({
  id: z.uuid(),
  reference_code: z.string().min(1),
});

function parseCreatedBooking(value: Json): { id: string; reference_code: string } | null {
  const parsed = createdBookingSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function knownBookingWriteError(message: string): string | null {
  if (message.includes("DATE_HELD")) return CLIENT_DATE_TAKEN_MESSAGE;
  if (message.includes("LEAD_TIME")) return DATE_TOO_SOON_MESSAGE;
  if (message.includes("CATERING_REQUIRED")) {
    return "This venue requires its in-house catering.";
  }
  if (message.includes("VENUE_UNAVAILABLE")) return "That venue is no longer available.";
  if (message.includes("TOO_MANY_GUESTS")) return "This venue cannot hold that many guests.";
  return null;
}

function sumOf(
  drafts: readonly AddonDraft[],
  field: "client_price_kes" | "partner_cost_kes",
): number {
  return drafts.reduce((sum, draft) => sum + (draft[field] ?? 0), 0);
}

function buildMessages(
  request: BookingRequest,
  venue: VenueRow,
  referenceCode: string,
  drafts: readonly AddonDraft[],
  vendors: readonly VendorRow[],
): DispatchMessage[] {
  const messages: DispatchMessage[] = [
    {
      recipientType: "client",
      to: request.clientPhone,
      body: `Hi ${request.clientName}, we received your request ${referenceCode} for ${venue.title} on ${request.eventDate}. We'll contact you to confirm the date and share your quote.`,
    },
  ];

  if (venue.owner_private_phone) {
    messages.push({
      recipientType: "venue_owner",
      to: venue.owner_private_phone,
      body: `New inquiry ${referenceCode}: ${request.eventType}, ${request.guestCount} guests on ${request.eventDate}. Please confirm availability.`,
    });
  }

  for (const draft of drafts) {
    if (draft.fulfillment_type !== "platform_vendor") continue;
    const vendor = vendors.find((v) => v.id === draft.vendor_id);
    if (!vendor?.private_phone) continue;
    messages.push({
      recipientType: "vendor",
      to: vendor.private_phone,
      body: `New job ${referenceCode}: ${draft.category} at ${venue.title} (${venue.area}) on ${request.eventDate}, ${request.guestCount} guests.`,
    });
  }

  return messages;
}

export async function createBooking(
  supabase: Supabase,
  request: BookingRequest,
): Promise<CreateBookingResult> {
  const venueResult = await supabase
    .from("venues")
    .select("*")
    .eq("slug", request.venueSlug)
    .eq("status", "active")
    .maybeSingle();
  if (venueResult.error) {
    throw new Error(`Failed to load venue: ${venueResult.error.message}`);
  }
  const venue = venueResult.data;
  if (!venue) {
    return { ok: false, error: "That venue is no longer available." };
  }

  if (venue.is_simulated && !allowSampleBookings()) {
    return { ok: false, error: SAMPLE_BOOKING_ERROR };
  }

  if (!isBookableEventDate(request.eventDate)) {
    return { ok: false, error: DATE_TOO_SOON_MESSAGE };
  }
  const requiredAddon = missingRequiredAddon(venue, request.selection);
  if (requiredAddon) {
    return { ok: false, error: requiredAddon };
  }
  if (request.guestCount > venue.capacity_max) {
    return {
      ok: false,
      error: `This venue holds up to ${venue.capacity_max} guests.`,
    };
  }

  const dateIsFree = await isDateAvailable(
    supabase,
    venue.id,
    request.eventDate,
  );
  if (!dateIsFree) {
    return { ok: false, error: CLIENT_DATE_TAKEN_MESSAGE };
  }

  const vendorsResult = await supabase
    .from("vendors")
    .select("*")
    .eq("status", "active")
    .contains("area_coverage", [venue.area]);
  if (vendorsResult.error) {
    throw new Error(`Failed to load vendors: ${vendorsResult.error.message}`);
  }
  const vendors = vendorsResult.data;

  const drafts: AddonDraft[] = [];

  for (const category of ADDON_CATEGORIES) {
    const choice = request.selection[category];
    if (!choice) continue;

    const allowed = getAddonOptions(venue, category, vendors).some((option) =>
      isSameChoice(choice, option.choice),
    );
    if (!allowed) {
      return {
        ok: false,
        error: `That ${ADDON_LABELS[category]} choice is not available for this venue.`,
      };
    }

    switch (choice.fulfillment) {
      case "platform_vendor": {
        const vendor = vendors.find((v) => v.id === choice.vendorId);
        if (!vendor) {
          return { ok: false, error: "That vendor is no longer available." };
        }
        if (vendor.is_simulated && !allowSampleBookings()) {
          return { ok: false, error: SAMPLE_BOOKING_ERROR };
        }
        drafts.push({
          category,
          fulfillment_type: "platform_vendor",
          vendor_id: vendor.id,
          client_price_kes: vendor.client_price_kes,
          partner_cost_kes: vendor.partner_cost_kes,
        });
        break;
      }
      case "venue_included":
        drafts.push({
          category,
          fulfillment_type: "venue_included",
          vendor_id: null,
          client_price_kes: 0,
          partner_cost_kes: 0,
        });
        break;
      case "bring_your_own":
        drafts.push({
          category,
          fulfillment_type: "bring_your_own",
          vendor_id: null,
          client_price_kes: 0,
          partner_cost_kes: 0,
        });
        break;
    }
  }

  // Business assumption: the venue's base price passes to the owner at cost,
  // so our margin comes only from the vendor markup.
  const totalClientKes = venue.base_price_kes + sumOf(drafts, "client_price_kes");
  const totalInternalCostKes =
    venue.base_price_kes + sumOf(drafts, "partner_cost_kes");

  const messages = buildMessages(
    request,
    venue,
    "{{reference}}",
    drafts,
    vendors,
  ).map((message) => ({
    recipient_type: message.recipientType,
    channel: "simulated_whatsapp" as const,
    message_payload: { to: message.to, body: message.body },
  }));

  const bookingResult = await supabase.rpc("create_booking_request", {
    p_venue_id: venue.id,
    p_client_name: request.clientName,
    p_client_phone: request.clientPhone,
    p_event_date: request.eventDate,
    p_guest_count: request.guestCount,
    p_event_type: request.eventType,
    p_total_client_kes: totalClientKes,
    p_total_internal_cost_kes: totalInternalCostKes,
    p_addons: drafts,
    p_messages: messages,
  });
  if (bookingResult.error) {
    const known = knownBookingWriteError(bookingResult.error.message);
    if (known) return { ok: false, error: known };
    throw new Error(`Failed to create booking: ${bookingResult.error.message}`);
  }

  const created = parseCreatedBooking(bookingResult.data);
  if (!created) {
    throw new Error("Failed to create booking: missing reference.");
  }

  return {
    ok: true,
    bookingId: created.id,
    referenceCode: created.reference_code,
    totalClientKes,
    hasSeparatelyPricedItems: drafts.some(
      (draft) => draft.fulfillment_type === "venue_included",
    ),
  };
}