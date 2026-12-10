import { LegalPage } from "@/components/legal-page";
import { refundsDocument } from "@/lib/legal-content";
import { publicPageMetadata } from "@/lib/site";

export const metadata = publicPageMetadata({
  title: "Cancellation and Refund Policy",
  description:
    "When a Bustani deposit is refunded in full, when it is kept, and how the team pays a refund.",
  path: "/refunds",
});

export default function RefundsPage() {
  return <LegalPage document={refundsDocument()} />;
}
