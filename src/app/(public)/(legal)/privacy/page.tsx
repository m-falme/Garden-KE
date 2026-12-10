import { LegalPage } from "@/components/legal-page";
import { privacyDocument } from "@/lib/legal-content";
import { publicPageMetadata } from "@/lib/site";

export const metadata = publicPageMetadata({
  title: "Privacy Policy",
  description:
    "What Bustani collects for a booking, why, who we share it with, your rights under Kenya's Data Protection Act 2019, and how to complain.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return <LegalPage document={privacyDocument()} />;
}
