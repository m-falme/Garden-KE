import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { bookingRequestSchema } from "../src/lib/booking-schema";
import { createBooking } from "../src/services/booking.service";
import { advanceBooking, updateQuote } from "../src/services/pipeline.service";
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
  const created = await createBooking(
    supabase,
    bookingRequestSchema.parse({
      venueSlug: "karen-rose-garden",
      clientName: "Test Client",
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
    const belowCost = await updateQuote(supabase, id, 30000, 35000);
    assert.equal(belowCost.ok, false);
    console.log("PASS - a quote below cost is rejected");

    const valid = await updateQuote(supabase, id, 42000, 35000);
    assert.equal(valid.ok, true);
    const saved = await supabase
      .from("bookings")
      .select("total_client_kes, estimated_margin_kes")
      .eq("id", id)
      .single();
    assert.equal(saved.data?.total_client_kes, 42000);
    assert.equal(saved.data?.estimated_margin_kes, 7000);
    console.log("PASS - a valid quote is saved and the margin follows");

    assert.equal((await advanceBooking(supabase, id, "quoting")).ok, true);
    const quoted = await supabase
      .from("bookings")
      .select("deposit_kes")
      .eq("id", id)
      .single();
    assert.equal(quoted.data?.deposit_kes, 12600);
    console.log("PASS - the deposit is based on the edited quote");

    const frozen = await updateQuote(supabase, id, 50000, 35000);
    assert.equal(frozen.ok, false);
    console.log("PASS - the quote is frozen once it has been sent");
  } catch (error) {
    console.log("FAIL");
    console.error(error);
    process.exitCode = 1;
  } finally {
    await supabase.from("bookings").delete().eq("id", id);
  }
}

main();