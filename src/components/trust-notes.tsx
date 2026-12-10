import Link from "next/link";
import { refundRuleSummary } from "@/lib/cancellation-copy";

const NOTES = [
  {
    title: "A 24-hour hold",
    body: "The date is held after the quote is ready, and only for 24 hours.",
  },
  {
    title: "30% now, 70% on the day",
    body: "The deposit is paid in the app. The balance is paid on the day, outside the app.",
  },
  {
    title: "Sample listings are marked",
    body: "Example spaces and vendors say Sample listing. They are not a count of real hosts.",
  },
] as const;

export function TrustNotes() {
  return (
    <section
      aria-labelledby="trust-heading"
      className="mx-auto mt-8 w-full max-w-6xl px-4 sm:px-6"
    >
      <h2 id="trust-heading" className="font-heading text-title font-bold tracking-tight">
        What you can count on
      </h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {NOTES.map((note) => (
          <li key={note.title} className="rounded-3xl bg-sand p-4">
            <h3 className="font-semibold">{note.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {note.body}
            </p>
          </li>
        ))}
        <li className="rounded-3xl bg-sand p-4">
          <h3 className="font-semibold">The refund rule, in short</h3>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {refundRuleSummary()}{" "}
            <Link
              href="/refunds"
              className="font-semibold text-primary underline decoration-primary/40 underline-offset-2"
            >
              Read refunds
            </Link>
          </p>
        </li>
      </ul>
    </section>
  );
}
