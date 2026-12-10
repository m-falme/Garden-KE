import Link from "next/link";
import {
  balanceShareLabel,
  depositShareLabel,
  refundRuleSummary,
} from "@/lib/cancellation-copy";
import { estimateDepositSplit, formatKes } from "@/lib/pricing";

export function PriceBreakdown({
  totalKes,
  separatelyPriced = false,
  heading = "Estimated total",
}: {
  totalKes: number;
  separatelyPriced?: boolean;
  heading?: string;
}) {
  const split = estimateDepositSplit(totalKes);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-muted-foreground">{heading}</p>
        <p className="font-heading text-2xl font-bold">{formatKes(totalKes)}</p>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-2xl bg-secondary px-3 py-2">
          <dt className="text-secondary-foreground">{depositShareLabel()}</dt>
          <dd className="font-semibold">{formatKes(split.depositKes)}</dd>
        </div>
        <div className="rounded-2xl bg-sand px-3 py-2">
          <dt>{balanceShareLabel()}</dt>
          <dd className="font-semibold">{formatKes(split.balanceKes)}</dd>
        </div>
      </dl>
      <p className="text-sm leading-relaxed text-muted-foreground">
        The deposit is paid in the app. The balance is paid on the day, outside
        the app.
        {separatelyPriced
          ? " Venue chefs are quoted separately and are not in these amounts."
          : ""}
      </p>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {refundRuleSummary()}{" "}
        <Link
          href="/refunds"
          className="font-semibold text-primary underline decoration-primary/40 underline-offset-2"
        >
          Refunds
        </Link>
      </p>
    </div>
  );
}
