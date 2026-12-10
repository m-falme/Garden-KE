import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { z } from "zod";
import { BookingActions } from "@/components/admin/booking-actions";
import { StatusBadge } from "@/components/admin/status-badge";
import { requireAdmin } from "@/lib/auth/admin";
import {
  FULFILLMENT_LABELS,
  categoryLabel,
  dispatchChannelLabel,
  formatDateTime,
  formatEventDate,
  paymentReferenceLabel,
} from "@/lib/format";
import { effectiveBookingStatus } from "@/lib/booking-policy";
import { balanceDueOnTheDayKes } from "@/lib/deposit";
import { formatKes } from "@/lib/pricing";
import { getBookingDetail, parsePayload } from "@/lib/queries/admin-bookings";

export const metadata: Metadata = { title: "Booking" };

type BookingPageProps = { params: Promise<{ id: string }> };

const RECIPIENT_LABELS = {
  client: "Client",
  venue_owner: "Venue owner",
  vendor: "Vendor",
} as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-heading text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b py-3 text-sm last:border-b-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}

export default async function AdminBookingPage({ params }: BookingPageProps) {
  await requireAdmin();

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    notFound();
  }

  const booking = await getBookingDetail(id);
  if (!booking) {
    notFound();
  }

  const status = effectiveBookingStatus(booking.status, booking.hold_expires_at);
  const refundOwed = booking.payments.find(
    (payment) => payment.kind === "refund" && payment.status === "refund_pending",
  );

  return (
    <main className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <h1 className="font-heading text-2xl font-bold">
            {booking.reference_code}
          </h1>
          <StatusBadge status={status} />
        </div>
        <p className="text-sm text-muted-foreground">
          Created {formatDateTime(booking.created_at)}
        </p>
      </div>

      <BookingActions
        bookingId={booking.id}
        status={status}
        totalClientKes={booking.total_client_kes}
        totalInternalCostKes={booking.total_internal_cost_kes}
        refundPaymentId={refundOwed?.id ?? null}
      />

      <div className="grid gap-8 md:grid-cols-2">
        <Section title="Client and event">
          <dl className="rounded-2xl border bg-card px-4">
            <Row label="Client" value={booking.client_name} />
            <Row
              label="Phone"
              value={
                <a href={`tel:${booking.client_phone}`}>{booking.client_phone}</a>
              }
            />
            <Row label="Event" value={booking.event_type} />
            <Row label="Date" value={formatEventDate(booking.event_date)} />
            <Row label="Guests" value={booking.guest_count} />
          </dl>
        </Section>

        <Section title="Venue">
          <dl className="rounded-2xl border bg-card px-4">
            <Row label="Space" value={booking.venues.title} />
            <Row label="Area" value={booking.venues.area} />
            <Row
              label="Owner phone"
              value={booking.venues.owner_private_phone ?? "Not set"}
            />
            <Row
              label="Base price"
              value={formatKes(booking.venues.base_price_kes)}
            />
          </dl>
        </Section>
      </div>

      <Section title="Add-ons">
        {booking.booking_addons.length === 0 ? (
          <p className="text-sm text-muted-foreground">No add-ons chosen.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {booking.booking_addons.map((addon) => (
              <li
                key={addon.id}
                className="flex flex-col gap-1 rounded-2xl border bg-card p-4 text-sm sm:flex-row sm:justify-between"
              >
                <div className="flex flex-col gap-0.5">
                  <span className="font-semibold">
                    {categoryLabel(addon.category)}
                  </span>
                  <span className="text-muted-foreground">
                    {FULFILLMENT_LABELS[addon.fulfillment_type]}
                    {addon.vendors ? ` · ${addon.vendors.name}` : ""}
                    {addon.vendors?.private_phone
                      ? ` · ${addon.vendors.private_phone}`
                      : ""}
                  </span>
                </div>
                <div className="flex flex-col sm:items-end">
                  <span>Client pays {formatKes(addon.client_price_kes)}</span>
                  <span className="text-muted-foreground">
                    Vendor cost {formatKes(addon.partner_cost_kes)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Money">
        <dl className="rounded-2xl border bg-card px-4">
          <Row label="Client total" value={formatKes(booking.total_client_kes)} />
          <Row
            label="Internal cost"
            value={formatKes(booking.total_internal_cost_kes)}
          />
          <Row
            label="Margin"
            value={formatKes(booking.estimated_margin_kes ?? 0)}
          />
          <Row
            label="Deposit (30%)"
            value={
              booking.deposit_kes === null
                ? "Not requested"
                : formatKes(booking.deposit_kes)
            }
          />
          <Row
            label="Due on the day"
            value={
              booking.deposit_kes === null
                ? "Set when the quote is sent"
                : formatKes(
                    balanceDueOnTheDayKes(
                      booking.total_client_kes,
                      booking.deposit_kes,
                    ),
                  )
            }
          />
          {status === "quoting" && booking.hold_expires_at && (
            <Row label="Hold until" value={formatDateTime(booking.hold_expires_at)} />
          )}
          <Row
            label="Payment reference"
            value={paymentReferenceLabel(booking.payment_reference)}
          />
        </dl>
        <p className="text-sm text-muted-foreground">
          The balance is paid on the day, outside the app. Deposits recorded
          here are simulated test payments. M-Pesa is not called.
        </p>
        {booking.payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No ledger rows yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {booking.payments.map((payment) => (
              <li key={payment.id} className="rounded-2xl border bg-card p-4 text-sm">
                <p className="flex flex-wrap justify-between gap-2 font-semibold">
                  <span>
                    {payment.kind === "deposit" ? "Deposit" : "Refund"} ·{" "}
                    {payment.status.replaceAll("_", " ")}
                  </span>
                  <span>{formatKes(payment.amount_kes)}</span>
                </p>
                <p className="mt-1 text-muted-foreground">
                  {payment.provider === "simulated" ? "Simulated" : payment.provider}
                  {payment.provider_reference
                    ? ` · ${paymentReferenceLabel(payment.provider_reference)}`
                    : ""}
                  {" · "}
                  {formatDateTime(payment.created_at)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Message log">
        <p className="text-sm text-muted-foreground">
          These are copies kept for the team. Bustani does not send WhatsApp or SMS.
        </p>
        {booking.dispatch_logs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No messages yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {booking.dispatch_logs.map((log) => {
              const payload = parsePayload(log.message_payload);
              return (
                <li key={log.id} className="rounded-2xl border bg-card p-4 text-sm">
                  <p className="flex flex-wrap justify-between gap-2 text-muted-foreground">
                    <span>
                      To {RECIPIENT_LABELS[log.recipient_type]} · {payload.to}
                      {" · "}
                      {dispatchChannelLabel(log.channel)}
                    </span>
                    <span>{formatDateTime(log.created_at)}</span>
                  </p>
                  <p className="mt-2">{payload.body}</p>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </main>
  );
}