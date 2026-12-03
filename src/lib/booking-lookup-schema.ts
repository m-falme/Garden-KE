import { z } from "zod";
import { normalizeKenyanPhone } from "@/lib/booking-schema";

export const bookingLookupSchema = z.object({
  referenceCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^GRD-\d{3,8}$/),
  phone: z.string().transform((value, ctx) => {
    const phone = normalizeKenyanPhone(value);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "Invalid phone number" });
      return z.NEVER;
    }
    return phone;
  }),
});

export type BookingLookup = z.infer<typeof bookingLookupSchema>;