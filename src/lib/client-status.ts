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
    message: "Pay the deposit with M-Pesa to lock in your date.",
  },
  deposit_paid: {
    title: "Deposit received",
    message: "Thank you. We are confirming everything with the venue and crew.",
  },
  confirmed: {
    title: "Booking confirmed",
    message: "You are all set. We will remind you as the day gets closer.",
  },
  cancelled: {
    title: "Booking cancelled",
    message: "This booking was cancelled. Contact us if this is a mistake.",
  },
};

export const PROGRESS_STEPS = [
  { status: "inquiry", label: "Request received" },
  { status: "quoting", label: "Quote sent" },
  { status: "deposit_paid", label: "Deposit received" },
  { status: "confirmed", label: "Booking confirmed" },
] as const satisfies readonly { status: BookingStatus; label: string }[];

