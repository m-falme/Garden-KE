import { paymentPromptMode } from "@/lib/daraja/config";
import { howItWorks } from "@/lib/profile-content";

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-heading"
      className="mx-auto mt-10 w-full max-w-6xl scroll-mt-20 px-4 sm:px-6"
    >
      <h2 id="how-heading" className="font-heading text-title font-bold tracking-tight">
        How a booking works
      </h2>
      <ol className="mt-4 grid gap-3 md:grid-cols-3">
        {howItWorks(paymentPromptMode()).map((step, index) => (
          <li key={step.title} className="flex flex-col gap-2 rounded-3xl border bg-card p-4">
            <span className="flex size-8 items-center justify-center rounded-full bg-primary font-heading text-sm font-bold text-primary-foreground">
              {index + 1}
            </span>
            <h3 className="font-heading text-lg font-bold">{step.title}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {step.description}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
