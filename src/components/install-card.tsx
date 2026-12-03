"use client";

import { Share } from "lucide-react";
import { useInstallState } from "@/lib/install-prompt";

export function InstallCard() {
  const { state, install } = useInstallState();

  if (state === "available") {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border bg-secondary p-4">
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-semibold text-secondary-foreground">
            Install Bustani
          </p>
          <p className="text-sm text-muted-foreground">
            Open it from your home screen, like any other app.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void install()}
          className="h-12 rounded-full bg-primary text-sm font-semibold text-primary-foreground"
        >
          Install app
        </button>
      </div>
    );
  }

  if (state === "ios-manual") {
    return (
      <div className="flex items-start gap-3 rounded-2xl border bg-secondary p-4">
        <Share className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
        <p className="text-sm text-secondary-foreground">
          To install: tap the <span className="font-semibold">Share</span> button
          in Safari, then <span className="font-semibold">Add to Home Screen</span>.
        </p>
      </div>
    );
  }

  return null;
}