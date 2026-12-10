import Link from "next/link";

const LINK_CLASS =
  "font-semibold text-primary underline decoration-primary/40 underline-offset-2";

function ConsentLine({
  lead,
  className = "",
}: {
  lead: string;
  className?: string;
}) {
  return (
    <p className={`text-xs leading-relaxed text-muted-foreground ${className}`}>
      {lead}{" "}
      <Link href="/terms" className={LINK_CLASS}>
        Terms
      </Link>{" "}
      and{" "}
      <Link href="/refunds" className={LINK_CLASS}>
        Refund Policy
      </Link>
      .
    </p>
  );
}

export function RequestConsentLine({ className }: { className?: string }) {
  return (
    <ConsentLine
      lead="By sending a request you agree to the"
      className={className}
    />
  );
}

export function DepositConsentLine({ className }: { className?: string }) {
  return (
    <ConsentLine
      lead="By paying the deposit you agree to the"
      className={className}
    />
  );
}
