"use client";

import { useEffect, useState, type InputHTMLAttributes } from "react";
import {
  checkDateAvailability,
  type AvailabilityStatus,
} from "@/app/actions/availability";
import { earliestBookableDate } from "@/lib/booking-policy";

type AvailabilityDateInputProps = {
  venueSlug: string;
  inputProps: InputHTMLAttributes<HTMLInputElement>;
  className: string;
};

type Check = { date: string; status: AvailabilityStatus };

const NOTE_ID = "date-availability";

function messageFor(date: string, status: AvailabilityStatus | null): string {
  if (!date) return "";
  if (status === null) return "Checking availability...";
  if (status === "available") return "This date is available.";
  if (status === "taken") {
    return "This date is not available. Please choose another.";
  }
  return "";
}

function toneFor(status: AvailabilityStatus | null): string {
  if (status === "taken") return "text-destructive";
  if (status === "available") return "text-primary";
  return "text-muted-foreground";
}

export function AvailabilityDateInput({
  venueSlug,
  inputProps,
  className,
}: AvailabilityDateInputProps) {
  const [date, setDate] = useState("");
  const [check, setCheck] = useState<Check | null>(null);

  useEffect(() => {
    if (!date) return;

    let ignore = false;
    checkDateAvailability({ venueSlug, eventDate: date })
      .then((result) => {
        if (!ignore) setCheck({ date, status: result.status });
      })
      .catch(() => {
        if (!ignore) setCheck({ date, status: "unknown" });
      });

    return () => {
      ignore = true;
    };
  }, [venueSlug, date]);

  const status = check !== null && check.date === date ? check.status : null;
  const describedBy = [
    inputProps["aria-describedby"],
    date ? NOTE_ID : undefined,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <input
        {...inputProps}
        type="date"
        min={earliestBookableDate()}
        required
        aria-describedby={describedBy || undefined}
        onChange={(event) => setDate(event.target.value)}
        className={className}
      />
      <p
        id={NOTE_ID}
        aria-live="polite"
        className={`text-sm ${toneFor(status)}`}
      >
        {messageFor(date, status)}
      </p>
    </>
  );
}