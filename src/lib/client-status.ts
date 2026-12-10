import type { BookingStatus } from "@/lib/booking-status";

export const CLIENT_STATUS_COPY: Record<
  BookingStatus,
  { title: string; message: string }
> = {
  inquiry: {
    title: "Request received",
    message: "We are checking your date with the venue and your crew.",
  },
  quoting: {
    title: "Your quote is ready",
    message: "We'll contact you about the deposit to hold your date.",
  },
  deposit_paid: {
    title: "Test deposit recorded",
    message:
      "This is a simulated payment. No M-Pesa charge was made. We'll contact you to confirm the booking.",
  },
  confirmed: {
    title: "Booking confirmed",
    message: "Your date is confirmed. We'll contact you if anything changes.",
  },
  cancelled: {
    title: "Booking cancelled",
    message: "This booking was cancelled. Contact us if this is a mistake.",
  },
};

export const PROGRESS_STEPS = [
  { status: "inquiry", label: "Request received" },
  { status: "quoting", label: "Quote sent" },
  { status: "deposit_paid", label: "Test deposit" },
  { status: "confirmed", label: "Booking confirmed" },
] as const satisfies readonly { status: BookingStatus; label: string }[];

