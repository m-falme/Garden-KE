"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { z } from "zod";
import { lookupBooking } from "@/app/actions/booking-lookup";
import { bookingLookupSchema } from "@/lib/booking-lookup-schema";
import { phoneEntryNote } from "@/lib/phone-entry";

const INPUT_CLASS = "h-12 w-full rounded-xl border bg-background px-4 text-base";

export function BookingLookupForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Partial<Record<string, string>>>({});
  const [phone, setPhone] = useState("");
  const [isPending, startTransition] = useTransition();
  const phoneNote = phoneEntryNote(phone);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = {
      ...Object.fromEntries(new FormData(event.currentTarget)),
      phone,
    };
    const parsed = bookingLookupSchema.safeParse(input);
    if (!parsed.success) {
      const flat = z.flattenError(parsed.error).fieldErrors;
      setFields({
        referenceCode: flat.referenceCode?.[0]
          ? "Enter a reference like GRD-101."
          : undefined,
        phone: flat.phone?.[0]
          ? "Enter the Kenyan mobile you booked with: 07xx, 01xx, or 2547xx."
          : undefined,
      });
      setError(null);
      return;
    }

    setFields({});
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
          aria-invalid={fields.referenceCode ? true : undefined}
          aria-describedby={fields.referenceCode ? "referenceCode-error" : undefined}
          className={INPUT_CLASS}
        />
        {fields.referenceCode && (
          <p id="referenceCode-error" className="text-sm text-destructive">
            {fields.referenceCode}
          </p>
        )}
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
          inputMode="tel"
          placeholder="0712 345 678"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          aria-invalid={fields.phone ? true : undefined}
          aria-describedby={fields.phone ? "phone-error" : "phone-hint"}
          className={INPUT_CLASS}
        />
        <p id="phone-hint" className={`text-sm ${phoneNote.ok ? "text-primary" : "text-muted-foreground"}`}>
          {phoneNote.text}
        </p>
        {fields.phone && (
          <p id="phone-error" className="text-sm text-destructive">
            {fields.phone}
          </p>
        )}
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
        className="h-12 rounded-full bg-primary text-base font-semibold text-primary-foreground disabled:opacity-60"
      >
        {isPending ? "Looking..." : "Find my booking"}
      </button>
    </form>
  );
}