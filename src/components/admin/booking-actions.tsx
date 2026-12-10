"use client";

import { useState, useTransition, type FormEvent } from "react";
import {
  advanceBookingAction,
  markRefundPaidAction,
  updateQuoteAction,
} from "@/app/actions/admin-bookings";
import { DepositConsentLine } from "@/components/legal-consent";
import { cancellationConfirmCopy } from "@/lib/cancellation-copy";
import {
  STATUS_LABELS,
  getNextStatuses,
  type BookingStatus,
} from "@/lib/booking-status";

type BookingActionsProps = {
  bookingId: string;
  status: BookingStatus;
  totalClientKes: number;
  totalInternalCostKes: number;
  refundPaymentId: string | null;
  collectsMpesa: boolean;
  eventDate: string;
  succeededDepositKes: number | null;
};

type Message = { kind: "success" | "error"; text: string };

const ACTION_LABELS: Record<BookingStatus, string> = {
  inquiry: "Reopen",
  quoting: "Mark quote ready",
  deposit_paid: "Record test deposit",
  confirmed: "Confirm booking",
  cancelled: "Cancel booking",
  expired: "Expire hold",
};

const INPUT_CLASS = "h-12 w-full rounded-xl border bg-background px-4 text-base";
const GENERIC_ERROR: Message = {
  kind: "error",
  text: "Something went wrong. Please try again.",
};

export function BookingActions({
  bookingId,
  status,
  totalClientKes,
  totalInternalCostKes,
  refundPaymentId,
  collectsMpesa,
  eventDate,
  succeededDepositKes,
}: BookingActionsProps) {
  const [message, setMessage] = useState<Message | null>(null);
  const [isPending, startTransition] = useTransition();
  const nextStatuses = getNextStatuses(status).filter(
    (next) => !(collectsMpesa && next === "deposit_paid"),
  );

  function runAdvance(to: BookingStatus) {
    if (
      to === "cancelled" &&
      !window.confirm(
        cancellationConfirmCopy({
          fromStatus: status,
          eventDate,
          cancelledAt: new Date(),
          succeededDepositKes,
        }),
      )
    ) {
      return;
    }

    setMessage(null);
    startTransition(async () => {
      try {
        const result = await advanceBookingAction(bookingId, to);
        setMessage(
          result.ok
            ? { kind: "success", text: `Booking is now ${STATUS_LABELS[to]}.` }
            : { kind: "error", text: result.error },
        );
      } catch {
        setMessage(GENERIC_ERROR);
      }
    });
  }

  function handleQuoteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = {
      ...Object.fromEntries(new FormData(event.currentTarget)),
      bookingId,
    };

    setMessage(null);
    startTransition(async () => {
      try {
        const result = await updateQuoteAction(input);
        setMessage(
          result.ok
            ? { kind: "success", text: "Quote saved." }
            : { kind: "error", text: result.error },
        );
      } catch {
        setMessage(GENERIC_ERROR);
      }
    });
  }

  return (
    <section aria-labelledby="actions-heading" className="flex flex-col gap-4">
      <h2 id="actions-heading" className="font-heading text-xl font-bold">
        Actions
      </h2>

      {status === "inquiry" && (
        <form
          key={`${totalClientKes}-${totalInternalCostKes}`}
          onSubmit={handleQuoteSubmit}
          className="flex flex-col gap-3 rounded-2xl border bg-card p-4"
        >
          <p className="text-sm text-muted-foreground">
            Set the final quote, then mark it ready. The guest sees it when
            they look up the booking. We do not send WhatsApp or SMS. Add the
            venue chefs here if they apply: raise both numbers by what the
            venue charges.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="totalClientKes" className="text-sm font-medium">
                Client total (KES)
              </label>
              <input
                id="totalClientKes"
                name="totalClientKes"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                required
                defaultValue={totalClientKes}
                className={INPUT_CLASS}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="totalInternalCostKes"
                className="text-sm font-medium"
              >
                Internal cost (KES)
              </label>
              <input
                id="totalInternalCostKes"
                name="totalInternalCostKes"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                required
                defaultValue={totalInternalCostKes}
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={isPending}
            className="h-12 rounded-full border px-6 text-sm font-semibold disabled:opacity-60"
          >
            Save quote
          </button>
        </form>
      )}

      {status === "quoting" && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">
            {collectsMpesa
              ? "The guest pays the deposit from their booking page. M-Pesa sends a prompt to their phone. The quote holds the date for 24 hours."
              : "Recording the deposit is a simulated test payment. M-Pesa is not called. The quote holds the date for 24 hours."}
          </p>
          <DepositConsentLine />
        </div>
      )}

      {refundPaymentId && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              if (
                !window.confirm(
                  "Mark this refund as paid? This records that the guest was paid back. It does not send M-Pesa.",
                )
              ) {
                return;
              }
              setMessage(null);
              startTransition(async () => {
                try {
                  const result = await markRefundPaidAction(refundPaymentId);
                  setMessage(
                    result.ok
                      ? { kind: "success", text: "Refund marked paid." }
                      : { kind: "error", text: result.error },
                  );
                } catch {
                  setMessage(GENERIC_ERROR);
                }
              });
            }}
            className="h-12 w-fit rounded-full border px-6 text-sm font-semibold disabled:opacity-60"
          >
            Mark refund paid
          </button>
          <p className="text-sm text-muted-foreground">
            A deposit is owed back. Marking it paid does not send money.
          </p>
        </div>
      )}

      {nextStatuses.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No further actions for a {STATUS_LABELS[status].toLowerCase()} booking.
        </p>
      ) : (
        <div className="flex flex-wrap gap-3">
          {nextStatuses.map((next) => (
            <button
              key={next}
              type="button"
              disabled={isPending}
              onClick={() => runAdvance(next)}
              className={`h-12 rounded-full px-6 text-sm font-semibold disabled:opacity-60 ${
                next === "cancelled"
                  ? "border border-destructive text-destructive"
                  : "bg-primary text-primary-foreground"
              }`}
            >
              {ACTION_LABELS[next]}
            </button>
          ))}
        </div>
      )}

      {message && (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={`rounded-xl p-3 text-sm ${
            message.kind === "error"
              ? "bg-destructive/10 text-destructive"
              : "bg-secondary text-secondary-foreground"
          }`}
        >
          {message.text}
        </p>
      )}
    </section>
  );
}