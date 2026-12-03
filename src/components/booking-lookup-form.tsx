"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { lookupBooking } from "@/app/actions/booking-lookup";

const INPUT_CLASS = "h-12 w-full rounded-xl border bg-background px-4 text-base";

export function BookingLookupForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(event.currentTarget));

    setError(null);
    startTransition(async () => {
      try {
        const result = await lookupBooking(input);
        if (result.ok) {
          router.push(`/bookings/${result.bookingId}`);
          return;
        }
        setError(result.error);
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-5 flex flex-col gap-4 rounded-3xl border bg-card p-5"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="referenceCode" className="text-sm font-medium">
          Booking reference
        </label>
        <input
          id="referenceCode"
          name="referenceCode"
          type="text"
          autoCapitalize="characters"
          autoComplete="off"
          placeholder="GRD-101"
          required
          className={INPUT_CLASS}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="phone" className="text-sm font-medium">
          Phone number you booked with
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder="0712 345 678"
          required
          className={INPUT_CLASS}
        />
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="h-13 rounded-full bg-primary text-base font-semibold text-primary-foreground disabled:opacity-60"
      >
        {isPending ? "Looking..." : "Find my booking"}
      </button>
    </form>
  );
}