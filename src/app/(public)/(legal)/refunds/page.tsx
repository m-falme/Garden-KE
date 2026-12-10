import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { refundsDocument } from "@/lib/legal-content";

export const metadata: Metadata = {
  title: "Cancellation and Refund Policy",
  description:
    "When a Bustani deposit is refunded in full, when it is kept, and how the team pays a refund.",
};

export default function RefundsPage() {
  return <LegalPage document={refundsDocument()} />;
}
