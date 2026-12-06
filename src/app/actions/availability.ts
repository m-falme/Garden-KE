"use server";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDateAvailable } from "@/services/availability.service";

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

  const supabase = createAdminClient();

  const venueResult = await supabase
    .from("venues")
    .select("id")
    .eq("slug", parsed.data.venueSlug)
    .eq("status", "active")
    .maybeSingle();
  if (venueResult.error) {
    throw new Error(`Failed to load venue: ${venueResult.error.message}`);
  }
  if (!venueResult.data) {
    return { status: "unknown" };
  }

  const available = await isDateAvailable(
    supabase,
    venueResult.data.id,
    parsed.data.eventDate,
  );
  return { status: available ? "available" : "taken" };
}