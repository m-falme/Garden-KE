"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  payDepositAction,
  pollDepositAction,
} from "@/app/actions/guest-deposit";
import { DepositConsentLine } from "@/components/legal-consent";
import { MPESA_DECLINED_REASON, SANDBOX_PROMPT_NOTE } from "@/lib/payment-copy";
import { phoneEntryNote } from "@/lib/phone-entry";
import { formatKes } from "@/lib/pricing";

type Phase =
  | "ready"
  | "awaiting_pin"
  | "failed"
  | "expired"
  | "refund_owed"
  | "confirming"
  | "succeeded";

type DepositPayPanelProps = {
  bookingId: string;
  phase: Exclude<Phase, "succeeded">;
  depositKes: number;
  balanceKes: number;
  holdExpiresAt: string | null;
  phone: string;
  failureReason: string | null;
  refundReason: string | null;
  sandbox?: boolean;
};

const INPUT_CLASS = "h-12 w-full rounded-xl border bg-background px-4 text-base";

function remainingLabel(holdExpiresAt: string, nowMs: number): string {
  const left = Date.parse(holdExpiresAt) - nowMs;
  if (!Number.isFinite(left) || left <= 0) return "The hold has ended.";
  const minutes = Math.ceil(left / 60_000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours <= 0) return `Hold ends in ${rest} min.`;
  return `Hold ends in ${hours}h ${rest}m.`;
}

export function DepositPayPanel({
  bookingId,
  phase: initialPhase,
  depositKes,
  balanceKes,
  holdExpiresAt,
  phone: initialPhone,
  failureReason: initialFailure,
  refundReason,
  sandbox = false,
}: DepositPayPanelProps) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>(initialPhase);
  const [phone, setPhone] = useState(initialPhone);
  const [failureReason, setFailureReason] = useState(initialFailure);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isPending, startTransition] = useTransition();
  const holdOver = holdExpiresAt !== null && Date.parse(holdExpiresAt) <= nowMs;

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (phase !== "awaiting_pin" && phase !== "confirming") return;
    let cancelled = false;
    const tick = async () => {
      try {
        const result = await pollDepositAction(bookingId);
        if (cancelled || !result.ok) return;
        if (result.phase === "hidden") {
          setPhase("succeeded");
          router.refresh();
          return;
        }
        setPhase(result.phase);
        setFailureReason(result.failureReason);
        if (result.phase !== "awaiting_pin" && result.phase !== "confirming") {
          router.refresh();
        }
      } catch {
        // The next poll retries. The page stays on the prompt.
      }
    };
    const timer = setInterval(() => {
      void tick();
    }, 4_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [phase, bookingId, router]);

  function pay(event?: FormEvent) {
    event?.preventDefault();
    if (isPending || phone.trim() === "" || holdOver) return;
    setError(null);
    startTransition(async () => {
      try {
        const result = await payDepositAction(bookingId, phone);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setPhase(result.state === "succeeded" ? "succeeded" : "awaiting_pin");
        if (result.state === "succeeded") router.refresh();
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  }

  const showForm = phase === "ready" || phase === "failed";
  const phoneNote = phoneEntryNote(phone);
  const holdEnded =
    (phase === "expired" || holdOver) &&
    phase !== "refund_owed" &&
    phase !== "succeeded";

  return (
    <section
      aria-labelledby="deposit-heading"
      className="flex flex-col gap-3 rounded-3xl border bg-card p-4"
    >
      <h2 id="deposit-heading" className="font-heading text-xl font-bold">
        Pay the deposit
      </h2>
      <p className="text-sm leading-relaxed">
        <span className="font-semibold">Deposit, 30%: {formatKes(depositKes)}.</span>{" "}
        Due on the day, 70%: {formatKes(balanceKes)}. The rest is not collected
        in the app.
      </p>
      {sandbox && <p className="text-sm text-muted-foreground">{SANDBOX_PROMPT_NOTE}</p>}
      {holdExpiresAt && (
        <p role="timer" className="rounded-2xl bg-sand px-3 py-2 text-sm font-semibold">
          {remainingLabel(holdExpiresAt, nowMs)}
        </p>
      )}

      {phase === "awaiting_pin" && (
        <div role="status" className="rounded-2xl bg-secondary p-3 text-sm text-secondary-foreground">
          <p className="font-semibold">Waiting for your M-Pesa PIN</p>
          <p className="mt-1">
            {sandbox
              ? "Check the phone for the Safaricom test prompt and enter the PIN. This page checks every few seconds."
              : "Check your phone and enter the PIN. This page checks every few seconds. Leave it open until the result shows."}
          </p>
        </div>
      )}
      {phase === "confirming" && (
        <p role="status" className="rounded-2xl bg-secondary p-3 text-sm text-secondary-foreground">
          We&apos;re updating your booking with the M-Pesa result. Leave this
          page open for a moment.
        </p>
      )}
      {phase === "succeeded" && (
        <p role="status" className="rounded-2xl bg-secondary p-3 text-sm font-semibold text-secondary-foreground">
          Your M-Pesa deposit is recorded. The balance is due on the day.
        </p>
      )}
      {holdEnded && (
        <div role="status" className="rounded-2xl bg-sand p-3 text-sm">
          <p className="font-semibold">The 24-hour hold has ended</p>
          <p className="mt-1 text-muted-foreground">
            This date is free. If you already entered your PIN, the booking
            will not be confirmed. A refund is owed if M-Pesa took the deposit,
            and it is not sent automatically.
          </p>
          <Link href="/" className="mt-2 inline-flex font-semibold text-primary underline decoration-primary/40 underline-offset-2">
            Look at other dates
          </Link>
        </div>
      )}
      {phase === "refund_owed" && (
        <p role="status" className="rounded-2xl bg-sand p-3 text-sm">
          {refundReason ??
            "We received your M-Pesa payment but could not confirm the date. A refund is owed and is not sent automatically."}
        </p>
      )}
      {phase === "failed" && !holdOver && (
        <p role="alert" className="rounded-2xl bg-destructive/10 p-3 text-sm text-destructive">
          {failureReason ?? MPESA_DECLINED_REASON} You can try again while the hold
          lasts.
        </p>
      )}

      {showForm && !holdOver && (
        <form onSubmit={pay} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="mpesa-phone" className="text-sm font-medium">
              M-Pesa phone
            </label>
            <input
              id="mpesa-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              placeholder="0712 345 678"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              aria-describedby="mpesa-phone-hint"
              required
              className={INPUT_CLASS}
            />
            <p
              id="mpesa-phone-hint"
              className={`text-sm ${phoneNote.ok ? "text-primary" : "text-muted-foreground"}`}
            >
              {phoneNote.text}
            </p>
          </div>
          {error && (
            <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          )}
          <DepositConsentLine />
          <button
            type="submit"
            disabled={isPending || phone.trim() === ""}
            className="h-12 rounded-full bg-primary text-base font-semibold text-primary-foreground disabled:opacity-60"
          >
            {isPending ? "Sending the prompt..." : "Pay deposit with M-Pesa"}
          </button>
        </form>
      )}
    </section>
  );
}
