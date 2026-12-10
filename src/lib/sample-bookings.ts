export const SAMPLE_BOOKING_ERROR =
  "Sample listings are for browsing only. Booking and inquiries are closed.";

/** Dev and demo only. Production must leave ALLOW_SAMPLE_BOOKINGS unset. */
export function allowSampleBookings(): boolean {
  return process.env.ALLOW_SAMPLE_BOOKINGS?.trim() === "true";
}
