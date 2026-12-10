"use server";

import { z } from "zod";
import { isBookableEventDate } from "@/lib/booking-policy";
import { enforceIpRateLimit } from "@/lib/enforce-rate-limit";
import { RATE_LIMITS } from "@/lib/rate-limit";
import { createPublicClient } from "@/lib/supabase/public";

const inputSchema = z.object({
  venueSlug: z.string().min(1).max(100),
  eventDate: z.iso.date(),
});

export type AvailabilityStatus = "available" | "taken" | "unknown";

export type AvailabilityResult = { status: AvailabilityStatus };

export async function checkDateAvailability(
  input: unknown,
): Promise<AvailabilityResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "unknown" };
  }

  if (!isBookableEventDate(parsed.data.eventDate)) {
    return { status: "taken" };
  }

  const limit = await enforceIpRateLimit(RATE_LIMITS.availability);
  if (!limit.ok) {
    return { status: "unknown" };
  }

  const { data, error } = await createPublicClient().rpc(
    "venue_date_is_available",
    {
      p_venue_slug: parsed.data.venueSlug,
      p_event_date: parsed.data.eventDate,
    },
  );

  if (error) {
    return { status: "unknown" };
  }
  if (data === true) return { status: "available" };
  if (data === false) return { status: "taken" };
  return { status: "unknown" };
}