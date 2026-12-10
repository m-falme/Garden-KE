import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { bookingLookupSchema } from "../src/lib/booking-lookup-schema";
import { bookingRequestSchema } from "../src/lib/booking-schema";
import { findBookingId } from "../src/services/booking-lookup.service";
import { createBooking } from "../src/services/booking.service";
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

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

async function main() {
  const tidy = bookingLookupSchema.safeParse({
    referenceCode: "  grd-101 ",
    phone: "0712 345 678",
  });
  assert.equal(tidy.success, true);
  assert.deepEqual(tidy.data, {
    referenceCode: "GRD-101",
    phone: "+254712345678",
  });
  assert.equal(
    bookingLookupSchema.safeParse({ referenceCode: "banana", phone: "0712345678" })
      .success,
    false,
  );
  assert.equal(
    bookingLookupSchema.safeParse({ referenceCode: "GRD-101", phone: "12345" })
      .success,
    false,
  );
  console.log("PASS - input is tidied and nonsense is rejected");

  const created = await createBooking(
    supabase,
    bookingRequestSchema.parse({
      venueSlug: "karen-rose-garden",
      clientName: "Lookup Test",
      clientPhone: "0712 345 678",
      eventDate: daysFromNow(30),
      guestCount: 40,
      eventType: "Birthday",
      selection: {},
    }),
  );
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const id = created.bookingId;

  try {
    const row = await supabase
      .from("bookings")
      .select("reference_code")
      .eq("id", id)
      .single();
    const reference = row.data?.reference_code;
    assert.ok(reference);

    const lookup = bookingLookupSchema.parse({
      referenceCode: reference.toLowerCase(),
      phone: "0712 345 678",
    });
    assert.equal(
      await findBookingId(supabase, lookup.referenceCode, lookup.phone),
      id,
    );
    console.log("PASS - the right reference and phone find the booking");

    assert.equal(
      await findBookingId(supabase, reference, "+254722000000"),
      null,
    );
    console.log("PASS - the wrong phone finds nothing");

    assert.equal(
      await findBookingId(supabase, "GRD-99999999", "+254712345678"),
      null,
    );
    console.log("PASS - an unknown reference finds nothing");
  } catch (error) {
    console.log("FAIL");
    console.error(error);
    process.exitCode = 1;
  } finally {
    await supabase.from("bookings").delete().eq("id", id);
  }
}

main();