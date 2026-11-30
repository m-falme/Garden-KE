import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/admin/status-badge";
import { requireAdmin } from "@/lib/auth/admin";
import {
  BOOKING_STATUSES,
  STATUS_LABELS,
  parseBookingStatus,
} from "@/lib/booking-status";
import { formatEventDate } from "@/lib/format";
import { formatKes } from "@/lib/pricing";
import { listBookings } from "@/lib/queries/admin-bookings";

export const metadata: Metadata = { title: "Bookings" };

type BookingsPageProps = {
  searchParams: Promise<{ status?: string | string[] }>;
};

export default async function AdminBookingsPage({
  searchParams,
}: BookingsPageProps) {
  await requireAdmin();

  const { status: rawStatus } = await searchParams;
  const status = parseBookingStatus(
    Array.isArray(rawStatus) ? rawStatus[0] : rawStatus,
  );
  const bookings = await listBookings(status);

  const filters = [
    { label: "All", href: "/admin/bookings", active: status === undefined },
    ...BOOKING_STATUSES.map((value) => ({
      label: STATUS_LABELS[value],
      href: `/admin/bookings?status=${value}`,
      active: value === status,
    })),
  ];

  return (
    <main className="flex flex-col gap-5">
      <h1 className="font-heading text-2xl font-bold">Bookings</h1>

      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {filters.map((filter) => (
          <Link
            key={filter.label}
            href={filter.href}
            aria-current={filter.active ? "page" : undefined}
            className={`flex h-11 items-center rounded-full border px-5 text-sm font-medium ${
              filter.active
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card"
            }`}
          >
            {filter.label}
          </Link>
        ))}
      </nav>

      {bookings.length === 0 && (
        <p className="text-sm text-muted-foreground">No bookings here yet.</p>
      )}

      <ul className="flex flex-col gap-3">
        {bookings.map((booking) => (
          <li key={booking.id}>
            <Link
              href={`/admin/bookings/${booking.id}`}
              className="flex flex-col gap-2 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex flex-col gap-1">
                <span className="flex items-center gap-3">
                  <span className="font-semibold">{booking.reference_code}</span>
                  <StatusBadge status={booking.status} />
                </span>
                <span className="text-sm text-muted-foreground">
                  {booking.client_name} · {booking.venues.title}
                </span>
                <span className="text-sm text-muted-foreground">
                  {formatEventDate(booking.event_date)} · {booking.guest_count} guests
                </span>
              </div>
              <div className="flex flex-col sm:items-end">
                <span className="font-semibold">
                  {formatKes(booking.total_client_kes)}
                </span>
                <span className="text-sm text-muted-foreground">
                  Margin {formatKes(booking.estimated_margin_kes ?? 0)}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}