import { Suspense, type ReactNode } from "react";
import { BottomNav } from "@/components/bottom-nav";
import { SiteFooter } from "@/components/site-footer";

function BottomNavPlaceholder() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 bottom-0 h-16 border-t bg-card md:hidden"
    />
  );
}

export default function BrowseLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="pb-24 md:pb-0">
        {children}
        <SiteFooter />
      </div>
      <Suspense fallback={<BottomNavPlaceholder />}>
        <BottomNav />
      </Suspense>
    </>
  );
}