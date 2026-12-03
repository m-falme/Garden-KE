import { Suspense, type ReactNode } from "react";
import { BottomNav } from "@/components/bottom-nav";

function BottomNavPlaceholder() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 bottom-0 mx-auto h-16 max-w-md border-t bg-card"
    />
  );
}

export default function BrowseLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="pb-24">{children}</div>
      <Suspense fallback={<BottomNavPlaceholder />}>
        <BottomNav />
      </Suspense>
    </>
  );
}