"use client";

import { useState, useTransition } from "react";
import { recheckMpesaAction } from "@/app/actions/admin-bookings";

export function MpesaRecheckButton({ paymentId }: { paymentId: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="mt-3 flex flex-col gap-2">
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          setMessage(null);
          startTransition(async () => {
            try {
              const result = await recheckMpesaAction(paymentId);
              setIsError(!result.ok);
              setMessage(result.ok ? result.summary : result.error);
            } catch {
              setIsError(true);
              setMessage("Something went wrong. Please try again.");
            }
          });
        }}
        className="h-10 w-fit rounded-full border px-4 text-sm font-semibold disabled:opacity-60"
      >
        {isPending ? "Checking..." : "Re-check with M-Pesa"}
      </button>
      {message && (
        <p
          role={isError ? "alert" : "status"}
          className={isError ? "text-destructive" : "text-muted-foreground"}
        >
          {message}
        </p>
      )}
    </div>
  );
}
