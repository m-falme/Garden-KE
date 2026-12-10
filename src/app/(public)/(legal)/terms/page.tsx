import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { termsDocument } from "@/lib/legal-content";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "How Bustani bookings work: quotes, the 24-hour hold, the 30% M-Pesa deposit, the balance on the day, and cancellations under Kenyan law.",
};

export default function TermsPage() {
  return <LegalPage document={termsDocument()} />;
}
