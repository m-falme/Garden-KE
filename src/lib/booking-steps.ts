import { bookingRequestSchema } from "@/lib/booking-schema";

export const eventStepSchema = bookingRequestSchema.pick({
  eventDate: true,
  guestCount: true,
  eventType: true,
});

export const contactStepSchema = bookingRequestSchema.pick({
  clientName: true,
  clientPhone: true,
});
