import { STATUS_LABELS, type BookingStatus } from "@/lib/booking-status";

const BADGE_STYLES: Record<BookingStatus, string> = {
  inquiry: "bg-muted text-foreground",
  quoting: "bg-amber-100 text-amber-900",
  deposit_paid: "bg-sky-100 text-sky-900",
  confirmed: "bg-secondary text-secondary-foreground",
  cancelled: "bg-destructive/10 text-destructive",
  expired: "bg-muted text-muted-foreground",
};

export function StatusBadge({
  status,
  label,
}: {
  status: BookingStatus;
  label?: string;
}) {
  return (
    <span
      className={`inline-flex h-7 items-center rounded-full px-3 text-xs font-semibold ${BADGE_STYLES[status]}`}
    >
      {label ?? STATUS_LABELS[status]}
    </span>
  );
}