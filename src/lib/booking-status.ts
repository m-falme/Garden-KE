import type { Database } from "@/types/database";

export type BookingStatus = Database["public"]["Enums"]["booking_status"];

export const BOOKING_STATUSES: readonly BookingStatus[] = [
    "inquiry",
    "quoting",
    "deposit_paid",
    "confirmed",
    "cancelled",
    "expired",
];

export const STATUS_LABELS: Record<BookingStatus, string> = {
    inquiry: "Inquiry",
    quoting: "Quoting",
    deposit_paid: "Deposit paid (test)",
    confirmed: "Confirmed",
    cancelled: "Cancelled",
    expired: "Expired",
};

const TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
    inquiry: ["quoting", "cancelled"],
    quoting: ["deposit_paid", "cancelled", "expired"],
    deposit_paid: ["confirmed", "cancelled"],
    confirmed: ["cancelled"],
    cancelled: [],
    expired: [],
};

/** Expiry is applied when the hold lapses. It is not an admin button. */
const SYSTEM_ONLY = new Set<BookingStatus>(["expired"]);

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
    return TRANSITIONS[from].includes(to);
}

export function getNextStatuses(from: BookingStatus): readonly BookingStatus[] {
    return TRANSITIONS[from].filter((status) => !SYSTEM_ONLY.has(status));
}


export function parseBookingStatus(value: unknown): BookingStatus | undefined {
    if (typeof value !== "string") return undefined;
    return BOOKING_STATUSES.find((status) => status === value );
}