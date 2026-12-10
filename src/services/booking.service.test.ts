import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BookingRequest } from "@/lib/booking-schema";
import { SAMPLE_BOOKING_ERROR } from "@/lib/sample-bookings";
import { createBooking } from "@/services/booking.service";
import type { Database } from "@/types/database";

type Result = { data: unknown; error: { message: string } | null };

const request: BookingRequest = {
  venueSlug: "karen-rose-garden",
  clientName: "Amina Wanjiku",
  clientPhone: "+254712345678",
  eventDate: "2027-06-01",
  guestCount: 20,
  eventType: "Birthday",
  selection: {},
};

function venue(isSimulated: boolean) {
  return {
    id: "venue-1",
    slug: "karen-rose-garden",
    title: "Karen Rose Garden",
    description: "A sample garden",
    space_type: "garden",
    area: "Karen",
    capacity_max: 80,
    base_price_kes: 35000,
    includes_tents: true,
    includes_chairs: true,
    in_house_catering: "none",
    allows_outside_vendors: true,
    owner_private_phone: null,
    images: [],
    status: "active",
    is_simulated: isSimulated,
  };
}

function soundVendor(isSimulated: boolean) {
  return {
    id: "vendor-sound",
    name: "Mtaani Sound Co.",
    description: "PA system",
    category: "sound",
    area_coverage: ["Karen"],
    client_price_kes: 6000,
    partner_cost_kes: 4000,
    private_phone: "+254700000201",
    portfolio_images: [],
    status: "active",
    is_simulated: isSimulated,
  };
}

function chain(result: Result) {
  const builder: Record<string, unknown> = {};
  const self = () => builder;
  for (const name of ["select", "eq", "in", "limit", "neq", "contains", "order", "gt"]) {
    builder[name] = self;
  }
  builder.maybeSingle = () => Promise.resolve(result);
  builder.single = () => Promise.resolve(result);
  builder.then = (
    resolve: (value: Result) => unknown,
    reject?: (reason: unknown) => unknown,
  ) => Promise.resolve(result).then(resolve, reject);
  return builder;
}

function client(
  tables: Record<string, { select?: Result; insert?: Result }>,
  inserts: string[],
  rpcCalls: string[] = [],
) {
  return {
    rpc(name: string) {
      rpcCalls.push(name);
      return Promise.resolve({
        data: {
          id: "11111111-1111-4111-8111-111111111111",
          reference_code: "GRD-101",
        },
        error: null,
      });
    },
    from(table: string) {
      const spec = tables[table];
      if (!spec) {
        throw new Error(`unexpected table ${table}`);
      }
      return {
        select: () => chain(spec.select ?? { data: null, error: null }),
        insert: () => {
          inserts.push(table);
          return chain(spec.insert ?? { data: null, error: null });
        },
      };
    },
  } as unknown as SupabaseClient<Database>;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("createBooking sample listings", () => {
  it("refuses a sample venue before any booking row is written", async () => {
    vi.stubEnv("ALLOW_SAMPLE_BOOKINGS", "");
    const inserts: string[] = [];
    const supabase = client(
      { venues: { select: { data: venue(true), error: null } } },
      inserts,
    );

    const result = await createBooking(supabase, request);

    expect(result).toEqual({ ok: false, error: SAMPLE_BOOKING_ERROR });
    expect(inserts).toEqual([]);
  });

  it("refuses a sample vendor on a real venue before any booking row is written", async () => {
    vi.stubEnv("ALLOW_SAMPLE_BOOKINGS", "");
    const inserts: string[] = [];
    const supabase = client(
      {
        venues: { select: { data: venue(false), error: null } },
        bookings: { select: { data: [], error: null } },
        vendors: { select: { data: [soundVendor(true)], error: null } },
      },
      inserts,
    );

    const result = await createBooking(supabase, {
      ...request,
      selection: {
        sound: { fulfillment: "platform_vendor", vendorId: "vendor-sound" },
      },
    });

    expect(result).toEqual({ ok: false, error: SAMPLE_BOOKING_ERROR });
    expect(inserts).toEqual([]);
  });

  it("books a sample venue only when the demo flag is on", async () => {
    vi.stubEnv("ALLOW_SAMPLE_BOOKINGS", "true");
    const inserts: string[] = [];
    const rpcCalls: string[] = [];
    const supabase = client(
      {
        venues: { select: { data: venue(true), error: null } },
        bookings: { select: { data: [], error: null } },
        vendors: { select: { data: [], error: null } },
      },
      inserts,
      rpcCalls,
    );

    const result = await createBooking(supabase, request);

    expect(result.ok).toBe(true);
    expect(inserts).toEqual([]);
    expect(rpcCalls).toEqual(["create_booking_request"]);
  });

  it("still books a real venue when the demo flag is off", async () => {
    vi.stubEnv("ALLOW_SAMPLE_BOOKINGS", "");
    const inserts: string[] = [];
    const rpcCalls: string[] = [];
    const supabase = client(
      {
        venues: { select: { data: venue(false), error: null } },
        bookings: { select: { data: [], error: null } },
        vendors: { select: { data: [], error: null } },
      },
      inserts,
      rpcCalls,
    );

    const result = await createBooking(supabase, request);

    expect(result.ok).toBe(true);
    expect(inserts).toEqual([]);
    expect(rpcCalls).toEqual(["create_booking_request"]);
  });
});
