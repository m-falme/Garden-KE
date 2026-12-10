import { LegalPage } from "@/components/legal-page";
import { termsDocument } from "@/lib/legal-content";
import { publicPageMetadata } from "@/lib/site";

export const metadata = publicPageMetadata({
  title: "Terms of Service",
  description:
    "How Bustani bookings work: quotes, the 24-hour hold, the 30% M-Pesa deposit, the balance on the day, and cancellations under Kenyan law.",
  path: "/terms",
});

export default function TermsPage() {
  return <LegalPage document={termsDocument()} />;
}
