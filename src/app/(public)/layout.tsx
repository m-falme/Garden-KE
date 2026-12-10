import { Suspense, type ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";

function HeaderFallback() {
  return <div aria-hidden="true" className="h-14 border-b bg-background" />;
}

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Suspense fallback={<HeaderFallback />}>
        <SiteHeader />
      </Suspense>
      <div id="content" className="flex-1">
        {children}
      </div>
    </div>
  );
}
