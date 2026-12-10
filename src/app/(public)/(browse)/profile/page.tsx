import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarDays,
  ChevronDown,
  Heart,
  Leaf,
  MessageCircle,
  type LucideIcon,
} from "lucide-react";
import { InstallCard } from "@/components/install-card";
import { getSupportWhatsAppUrl } from "@/lib/contact";
import { paymentPromptMode } from "@/lib/daraja/config";
import { faqs, howItWorks } from "@/lib/profile-content";
import { publicPageMetadata } from "@/lib/site";

export const metadata: Metadata = publicPageMetadata({
  title: "Profile",
  description:
    "Private gardens, lawns and backyards for small gatherings, with sound, catering and photography arranged for you.",
  path: "/profile",
});

function QuickLink({
  href,
  label,
  icon: Icon,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-20 flex-col items-start justify-center gap-2 rounded-2xl border bg-card p-4 text-sm font-semibold"
    >
      <Icon className="size-6 text-primary" aria-hidden="true" />
      {label}
    </Link>
  );
}

export default function ProfilePage() {
  const supportUrl = getSupportWhatsAppUrl("Hi Bustani, I need some help.");

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 pt-6 sm:px-6">
      <header className="flex flex-col gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Leaf className="size-6" aria-hidden="true" />
          </span>
          <h1 className="font-heading text-title font-bold tracking-tight">
            Bustani
          </h1>
        </div>
        <p className="text-[15px] text-muted-foreground">
          Private gardens, lawns and backyards for small gatherings, with sound,
          catering and photography arranged for you.
        </p>
      </header>
      <InstallCard />

      <div className="grid grid-cols-2 gap-3">
        <QuickLink href="/saved" label="Saved spaces" icon={Heart} />
        <QuickLink href="/bookings" label="My bookings" icon={CalendarDays} />
      </div>

      <section aria-labelledby="how-heading" className="flex flex-col gap-4">
        <h2 id="how-heading" className="font-heading text-xl font-bold">
          How it works
        </h2>
        <ol className="flex flex-col gap-4">
          {howItWorks(paymentPromptMode()).map((step, index) => (
            <li key={step.title} className="flex items-start gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground">
                {index + 1}
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold">{step.title}</span>
                <span className="text-sm text-muted-foreground">
                  {step.description}
                </span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="faq-heading" className="flex flex-col gap-3">
        <h2 id="faq-heading" className="font-heading text-xl font-bold">
          Good to know
        </h2>
        {faqs(paymentPromptMode()).map((faq) => (
          <details
            key={faq.question}
            className="group rounded-2xl border bg-card px-4"
          >
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              {faq.question}
              <ChevronDown
                className="size-5 shrink-0 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <p className="pb-4 text-sm text-muted-foreground">{faq.answer}</p>
          </details>
        ))}
      </section>

      {supportUrl && (
        <a
          href={supportUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-13 items-center justify-center gap-2 rounded-full bg-primary text-base font-semibold text-primary-foreground"
        >
          <MessageCircle className="size-5" aria-hidden="true" />
          Chat with us on WhatsApp
        </a>
      )}
    </main>
  );
}