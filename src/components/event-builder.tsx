"use client";

import { useRouter } from "next/navigation";
import {
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import { z } from "zod";
import { submitBookingRequest } from "@/app/actions/booking";
import { AvailabilityDateInput } from "@/components/availability-date-input";
import { RequestConsentLine } from "@/components/legal-consent";
import {
  ListingImage,
  ListingPlaceholder,
  THUMB_IMAGE_SIZES,
} from "@/components/listing-image";
import { PriceBreakdown } from "@/components/price-breakdown";
import { SampleListingBadge } from "@/components/sample-listing-badge";
import { contactStepSchema, eventStepSchema } from "@/lib/booking-steps";
import { EVENT_TYPES } from "@/lib/event-types";
import { phoneEntryNote } from "@/lib/phone-entry";
import { depositShareLabel } from "@/lib/cancellation-copy";
import {
  ADDON_CATEGORIES,
  ADDON_LABELS,
  buildQuote,
  estimateDepositSplit,
  formatKes,
  getAddonOptions,
  isSameChoice,
  missingRequiredAddon,
  type AddonCategory,
  type AddonChoice,
  type Selection,
} from "@/lib/pricing";
import type { PublicVendor } from "@/lib/queries/vendors";
import type { PublicVenue } from "@/lib/queries/venues";

type EventBuilderProps = {
  venue: PublicVenue;
  vendors: PublicVendor[];
  sampleBookingsAllowed?: boolean;
};

type FormErrors = {
  message: string | null;
  fields: Partial<Record<string, string[]>>;
};

const NO_ERRORS: FormErrors = { message: null, fields: {} };
const INPUT_CLASS = "h-12 w-full rounded-xl border bg-background px-4 text-base";
const STEPS = ["Date", "Crew", "You"] as const;

function priceText(priceKes: number | null): string {
  if (priceKes === null) return "Quoted separately";
  if (priceKes === 0) return "No charge";
  return `+${formatKes(priceKes)}`;
}

function Field({
  label,
  name,
  error,
  hint,
  children,
}: {
  label: string;
  name: string;
  error: string | undefined;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${name}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${name}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function fieldErrorsFrom(error: z.ZodError): FormErrors["fields"] {
  return z.flattenError(error).fieldErrors;
}

export function EventBuilder({
  venue,
  vendors,
  sampleBookingsAllowed = false,
}: EventBuilderProps) {
  const router = useRouter();
  const [selection, setSelection] = useState<Selection>({});
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS);
  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState("");
  const [isPending, startTransition] = useTransition();
  const quote = buildQuote(venue, selection, vendors);
  const split = estimateDepositSplit(quote.totalKes);
  const phoneNote = phoneEntryNote(phone);

  function toggle(category: AddonCategory, choice: AddonChoice) {
    setSelection((current) => {
      if (isSameChoice(current[category], choice)) {
        const next = { ...current };
        delete next[category];
        return next;
      }
      return { ...current, [category]: choice };
    });
  }

  function fieldError(name: string): string | undefined {
    return errors.fields[name]?.[0];
  }

  function fieldProps(name: string) {
    const hasError = fieldError(name) !== undefined;
    const described = [
      hasError ? `${name}-error` : undefined,
      name === "clientPhone" ? "clientPhone-hint" : undefined,
    ]
      .filter(Boolean)
      .join(" ");
    return {
      id: name,
      name,
      "aria-invalid": hasError ? true : undefined,
      "aria-describedby": described || undefined,
    };
  }

  function readStep(form: HTMLFormElement) {
    const data = new FormData(form);
    return {
      eventDate: String(data.get("eventDate") ?? ""),
      guestCount: String(data.get("guestCount") ?? ""),
      eventType: String(data.get("eventType") ?? ""),
      clientName: String(data.get("clientName") ?? ""),
      clientPhone: phone,
    };
  }

  function goNext(form: HTMLFormElement) {
    const values = readStep(form);
    if (step === 0) {
      const parsed = eventStepSchema.safeParse(values);
      const guestCount = Number(values.guestCount);
      if (
        Number.isInteger(guestCount) &&
        guestCount > venue.capacity_max
      ) {
        setErrors({
          message: null,
          fields: {
            guestCount: [`This venue holds up to ${venue.capacity_max} guests.`],
          },
        });
        return;
      }
      if (!parsed.success) {
        setErrors({ message: null, fields: fieldErrorsFrom(parsed.error) });
        return;
      }
    }
    if (step === 1) {
      const missing = missingRequiredAddon(venue, selection);
      if (missing) {
        setErrors({ message: missing, fields: {} });
        return;
      }
    }
    setErrors(NO_ERRORS);
    setStep((current) => Math.min(current + 1, STEPS.length - 1));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (step < 2) {
      goNext(form);
      return;
    }

    const values = readStep(form);
    const contact = contactStepSchema.safeParse({
      clientName: values.clientName,
      clientPhone: values.clientPhone,
    });
    if (!contact.success) {
      setErrors({ message: null, fields: fieldErrorsFrom(contact.error) });
      return;
    }
    const missingAddon = missingRequiredAddon(venue, selection);
    if (missingAddon) {
      setErrors({ message: missingAddon, fields: {} });
      setStep(1);
      return;
    }

    const input = {
      ...Object.fromEntries(new FormData(form)),
      clientPhone: values.clientPhone,
      venueSlug: venue.slug,
      selection,
    };
    setErrors(NO_ERRORS);

    startTransition(async () => {
      try {
        const result = await submitBookingRequest(input);
        if (result.ok) {
          router.push(`/request-sent/${result.bookingId}`);
          return;
        }
        setErrors({ message: result.error, fields: result.fieldErrors });
        if (result.fieldErrors.eventDate || result.fieldErrors.guestCount || result.fieldErrors.eventType) {
          setStep(0);
        }
      } catch {
        setErrors({
          message: "Something went wrong. Please try again.",
          fields: {},
        });
      }
    });
  }

  function stepButtons(compact: boolean) {
    return (
      <div className="flex items-center gap-3">
        {step > 0 && (
          <button
            type="button"
            onClick={() => {
              setErrors(NO_ERRORS);
              setStep((current) => current - 1);
            }}
            className="h-12 rounded-full border px-5 text-sm font-semibold"
          >
            Back
          </button>
        )}
        <button
          type="submit"
          form="request-form"
          disabled={step === 2 && isPending}
          className="h-12 flex-1 rounded-full bg-primary px-5 text-base font-semibold text-primary-foreground disabled:opacity-60"
        >
          {step < 2 ? "Continue" : isPending ? "Sending..." : compact ? "Request" : "Request quote"}
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <div className="flex flex-col gap-6">
        <div className="rounded-3xl border bg-card p-4 lg:hidden">
          <PriceBreakdown
            totalKes={quote.totalKes}
            separatelyPriced={quote.hasSeparatelyPricedItems}
          />
        </div>
        <ol aria-label="Booking steps" className="grid grid-cols-3 gap-2">
          {STEPS.map((label, index) => {
            const current = index === step;
            const done = index < step;
            return (
              <li key={label} aria-current={current ? "step" : undefined}>
                <button
                  type="button"
                  disabled={index > step}
                  onClick={() => {
                    if (index < step) {
                      setErrors(NO_ERRORS);
                      setStep(index);
                    }
                  }}
                  className={`flex h-11 w-full items-center justify-center gap-2 rounded-full border text-sm font-semibold disabled:opacity-70 ${
                    current
                      ? "border-primary bg-primary text-primary-foreground"
                      : done
                        ? "border-primary bg-secondary text-secondary-foreground"
                        : "bg-card text-muted-foreground"
                  }`}
                >
                  <span aria-hidden="true">{index + 1}</span>
                  {label}
                </button>
              </li>
            );
          })}
        </ol>

        <form id="request-form" onSubmit={handleSubmit} className="flex flex-col gap-6">
          <fieldset className={step === 0 ? "flex min-w-0 flex-col gap-4 border-0 p-0" : "hidden"}>
            <div className="flex flex-col gap-1">
              <h2 className="font-heading text-xl font-bold">Date and guests</h2>
              <p className="text-sm text-muted-foreground">
                Same-day and past dates are not available. We check the date
                against other bookings.
              </p>
            </div>
            <Field label="Event date" name="eventDate" error={fieldError("eventDate")}>
              <AvailabilityDateInput
                venueSlug={venue.slug}
                inputProps={fieldProps("eventDate")}
                className={INPUT_CLASS}
              />
            </Field>
            <Field
              label="Number of guests"
              name="guestCount"
              error={fieldError("guestCount")}
            >
              <input
                {...fieldProps("guestCount")}
                type="number"
                inputMode="numeric"
                min={1}
                max={venue.capacity_max}
                placeholder={`Up to ${venue.capacity_max}`}
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Type of event" name="eventType" error={fieldError("eventType")}>
              <select {...fieldProps("eventType")} defaultValue="" className={INPUT_CLASS}>
                <option value="" disabled>
                  Choose an event type
                </option>
                {EVENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </Field>
          </fieldset>

          <fieldset className={step === 1 ? "flex min-w-0 flex-col gap-4 border-0 p-0" : "hidden"}>
            <div className="flex flex-col gap-1">
              <h2 id="build-heading" className="font-heading text-xl font-bold">
                Crew
              </h2>
              <p className="text-sm text-muted-foreground">
                Choose who handles each part. Sample vendors cannot be booked
                unless this environment is in demo mode.
              </p>
            </div>
            {ADDON_CATEGORIES.map((category) => {
              const options = getAddonOptions(venue, category, vendors);
              return (
                <div
                  key={category}
                  role="group"
                  aria-label={ADDON_LABELS[category]}
                  className="flex flex-col gap-2.5 rounded-2xl border bg-card p-4"
                >
                  <h3 className="text-base font-semibold">{ADDON_LABELS[category]}</h3>
                  {category === "catering" && venue.in_house_catering === "required" && (
                    <p className="text-sm text-muted-foreground">
                      Required for this space.
                    </p>
                  )}
                  {options.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      No options for this area yet.
                    </p>
                  )}
                  {options.map((option) => {
                    const isSelected = isSameChoice(selection[category], option.choice);
                    const sampleLocked = option.isSample && !sampleBookingsAllowed;
                    return (
                      <button
                        key={option.label}
                        type="button"
                        aria-pressed={isSelected}
                        disabled={sampleLocked}
                        onClick={() => toggle(category, option.choice)}
                        className={`flex min-h-14 items-start justify-between gap-3 rounded-xl border p-3 text-left disabled:opacity-60 ${
                          isSelected ? "border-primary bg-secondary" : "bg-background"
                        }`}
                      >
                        {option.photo !== "none" && (
                          <span className="relative h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-muted">
                            {option.photo === "placeholder" ? (
                              <ListingPlaceholder label={`${option.label}. No photo yet.`} />
                            ) : (
                              <ListingImage
                                src={option.photo.src}
                                alt={option.photo.alt}
                                sizes={THUMB_IMAGE_SIZES}
                              />
                            )}
                            {option.isSample && (
                              <SampleListingBadge className="absolute bottom-1.5 left-1.5 z-10 max-w-[calc(100%-0.75rem)] px-2 py-0.5 text-[10px] leading-none" />
                            )}
                          </span>
                        )}
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                            {option.label}
                            {option.isSample && option.photo === "none" && (
                              <SampleListingBadge />
                            )}
                          </span>
                          <span className="text-[13px] text-muted-foreground">
                            {sampleLocked
                              ? "Sample listing. Booking is closed."
                              : option.note}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm font-semibold text-primary">
                          {priceText(option.priceKes)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </fieldset>

          <fieldset className={step === 2 ? "flex min-w-0 flex-col gap-4 border-0 p-0" : "hidden"}>
            <div className="flex flex-col gap-1">
              <h2 className="font-heading text-xl font-bold">Your details</h2>
              <p className="text-sm text-muted-foreground">
                We use these when you look the booking up. The app does not
                send a text or WhatsApp.
              </p>
            </div>
            <Field label="Your name" name="clientName" error={fieldError("clientName")}>
              <input
                {...fieldProps("clientName")}
                type="text"
                autoComplete="name"
                className={INPUT_CLASS}
              />
            </Field>
            <Field
              label="Phone number"
              name="clientPhone"
              error={fieldError("clientPhone")}
              hint={phoneNote.text}
            >
              <input
                {...fieldProps("clientPhone")}
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                placeholder="0712 345 678"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className={INPUT_CLASS}
              />
            </Field>
          </fieldset>

          {errors.message && (
            <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              {errors.message}
            </p>
          )}
        </form>
      </div>

      <aside className="sticky top-20 hidden flex-col gap-4 rounded-3xl border bg-card p-5 lg:flex">
        <PriceBreakdown
          totalKes={quote.totalKes}
          separatelyPriced={quote.hasSeparatelyPricedItems}
          heading={
            quote.hasSeparatelyPricedItems
              ? "Estimated total, venue chefs extra"
              : "Estimated total"
          }
        />
        {step === 2 && <RequestConsentLine />}
        {stepButtons(false)}
      </aside>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(28,25,20,0.06)] lg:hidden">
        <div className="mx-auto flex max-w-6xl flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {depositShareLabel()} {formatKes(split.depositKes)}
            </p>
            <p className="font-heading text-lg font-bold">{formatKes(quote.totalKes)}</p>
          </div>
          {step === 2 && <RequestConsentLine />}
          {stepButtons(true)}
        </div>
      </div>
    </div>
  );
}
