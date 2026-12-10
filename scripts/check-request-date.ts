import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { bookingRequestSchema } from "../src/lib/booking-schema";
import { CLIENT_DATE_TAKEN_MESSAGE } from "../src/services/availability.service";
import { createBooking } from "../src/services/booking.service";
import { advanceBooking } from "../src/services/pipeline.service";
import type { Database } from "../src/types/database";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!url || !secretKey) {
  throw new Error("Missing env vars. Run with --env-file=.env.local");
}

// The seeded catalogue is simulated. These checks book it on purpose.
process.env.ALLOW_SAMPLE_BOOKINGS ||= "true";

const supabase = createClient<Database>(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const createdIds: string[] = [];

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

function requestFor(days: number) {
  return createBooking(
    supabase,
    bookingRequestSchema.parse({
      venueSlug: "karen-rose-garden",
      clientName: "Request Date Test",
      clientPhone: "0712 345 678",
      eventDate: daysFromNow(days),
      guestCount: 40,
      eventType: "Birthday",
      selection: {},
    }),
  );
}

async function mustCreate(days: number): Promise<string> {
  const result = await requestFor(days);
  if (!result.ok) {
    throw new Error(`Expected the request to be accepted: ${result.error}`);
  }
  createdIds.push(result.bookingId);
  return result.bookingId;
}

async function main() {
  try {
    const first = await mustCreate(210);
    assert.equal((await advanceBooking(supabase, first, "quoting")).ok, true);
    assert.equal(
      (await advanceBooking(supabase, first, "deposit_paid")).ok,
      true,
    );

    const refused = await requestFor(210);
    assert.equal(refused.ok, false);
    if (!refused.ok) {
      assert.equal(refused.error, CLIENT_DATE_TAKEN_MESSAGE);
    }
    console.log("PASS - a request for a held date is refused politely");

    await mustCreate(211);
    console.log("PASS - a request for another date is accepted");

    assert.equal((await advanceBooking(supabase, first, "cancelled")).ok, true);
    await mustCreate(210);
    console.log("PASS - after a cancellation the date can be requested again");
  } catch (error) {
    console.log("FAIL");
    console.error(error);
    process.exitCode = 1;
  } finally {
    if (createdIds.length > 0) {
      await supabase.from("bookings").delete().in("id", createdIds);
    }
  }
}

main();