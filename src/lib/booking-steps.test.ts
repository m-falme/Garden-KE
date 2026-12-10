import { describe, expect, it } from "vitest";
import { contactStepSchema, eventStepSchema } from "@/lib/booking-steps";

describe("eventStepSchema", () => {
  it("accepts a date, a guest count, and an event type", () => {
    const parsed = eventStepSchema.safeParse({
      eventDate: "2027-06-12",
      guestCount: "40",
      eventType: "Birthday",
    });
    expect(parsed.success).toBe(true);
  });

  it("asks for a date when the field is empty", () => {
    const parsed = eventStepSchema.safeParse({
      eventDate: "",
      guestCount: "2",
      eventType: "Birthday",
    });
    expect(parsed.success).toBe(false);
  });
});

describe("contactStepSchema", () => {
  it("normalises a 07xx phone", () => {
    const parsed = contactStepSchema.safeParse({
      clientName: "Amina Yusuf",
      clientPhone: "0712 345 678",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.clientPhone).toBe("+254712345678");
  });

  it("rejects a phone that is not a Kenyan mobile", () => {
    const parsed = contactStepSchema.safeParse({
      clientName: "Amina Yusuf",
      clientPhone: "0812345678",
    });
    expect(parsed.success).toBe(false);
  });
});
