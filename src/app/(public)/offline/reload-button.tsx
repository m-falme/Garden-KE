"use client";

import type { ReactNode } from "react";

export function ReloadButton({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className={className}
    >
      {children}
    </button>
  );
}
