import { Suspense } from "react";
import { connection } from "next/server";
import { LegalArticle, LegalFallback } from "@/components/legal-article";
import type { LegalDocument } from "@/lib/legal-content";
import { formatLegalUpdated, readLegalIdentity } from "@/lib/legal";

export function LegalPage({ document }: { document: LegalDocument }) {
  return (
    <Suspense fallback={<LegalFallback />}>
      <LegalBody document={document} />
    </Suspense>
  );
}

async function LegalBody({ document }: { document: LegalDocument }) {
  await connection();
  const identity = readLegalIdentity();
  return (
    <LegalArticle
      title={document.title}
      lede={document.lede}
      updatedLabel={formatLegalUpdated()}
      identity={identity}
      sections={document.sections}
      showToc={document.showToc}
    />
  );
}
