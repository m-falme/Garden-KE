import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { bookingRequestSchema } from "../src/lib/booking-schema";
import { DATE_TAKEN_MESSAGE } from "../src/services/availability.service";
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

async function makeBooking(days: number): Promise<string> {
  const created = await createBooking(
    supabase,
    bookingRequestSchema.parse({
      venueSlug: "karen-rose-garden",
      clientName: "Availability Test",
      clientPhone: "0712 345 678",
      eventDate: daysFromNow(days),
      guestCount: 40,
      eventType: "Birthday",
      selection: {},
    }),
  );
  if (!created.ok) {
    throw new Error(`Could not create test booking: ${JSON.stringify(created)}`);
  }
  createdIds.push(created.bookingId);
  return created.bookingId;
}

async function main() {
  const first = await makeBooking(200);
  const second = await makeBooking(200);

  try {
    assert.equal((await advanceBooking(supabase, first, "quoting")).ok, true);
    assert.equal(
      (await advanceBooking(supabase, first, "deposit_paid")).ok,
      true,
    );

    const blocked = await advanceBooking(supabase, second, "quoting");
    assert.equal(blocked.ok, false);
    if (!blocked.ok) {
      assert.equal(blocked.error, DATE_TAKEN_MESSAGE);
    }
    console.log("PASS - a quote cannot be sent for a date that is held");

    const bypass = await supabase
      .from("bookings")
      .update({
        status: "quoting",
        hold_expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        deposit_kes: 1000,
      })
      .eq("id", second);
    assert.equal(bypass.error?.code, "23505");
    console.log("PASS - the database refuses a second hold, even bypassing the app");

    const jump = await supabase
      .from("bookings")
      .update({ status: "confirmed" })
      .eq("id", second);
    assert.equal(jump.error?.code, "23514");
    console.log("PASS - the database rejects an illegal status jump");

    assert.equal((await advanceBooking(supabase, first, "cancelled")).ok, true);
    assert.equal((await advanceBooking(supabase, second, "quoting")).ok, true);
    console.log("PASS - cancelling frees the date");

    const other = await makeBooking(201);
    assert.equal((await advanceBooking(supabase, other, "quoting")).ok, true);
    assert.equal(
      (await advanceBooking(supabase, other, "deposit_paid")).ok,
      true,
    );
    console.log("PASS - other dates are not affected");
  } catch (error) {
    console.log("FAIL");
    console.error(error);
    process.exitCode = 1;
  } finally {
    await supabase.from("bookings").delete().in("id", createdIds);
  }
}

main();